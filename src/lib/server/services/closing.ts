import { carryForward } from '#lib/domain/closing';
import { addDays, formatDate } from '#lib/domain/dates';
import { blocking, type ChecklistItem } from '#lib/domain/closing';
import { db } from '../db';
import { BusinessError } from '../errors';
import { recordActivity } from './activity';
import { cashControls } from './cash';
import { proposeDepreciation } from './depreciation';
import { post } from './ledger';
import { listReviews } from './review';
import { proposeLoanInterest } from './loans';
import { proposeCutoff } from './cutoff';
import { proposeRelease } from './grants';

const plural = (count: number, one: string, many: string) =>
	count === 0 ? 'Rien à traiter.' : `${count} ${count === 1 ? one : many}`;

export async function closingChecklist(yearId: number): Promise<ChecklistItem[]> {
	const year = await db().fiscalYear.findUniqueOrThrow({ where: { id: yearId } });
	const { lockedUntil } = await db().organization.findUniqueOrThrow({ where: { id: 1 } });
	const [drafts, bank, cash, depreciation, interest, reviews, cutoff, release, manual] =
		await Promise.all([
			db().salesDocument.count({ where: { status: 'DRAFT' } }),
			db().bankTransaction.count({
				where: {
					date: { gte: year.startDate, lte: year.endDate },
					posted: false,
					ignored: false,
					archived: false,
					matches: { none: {} }
				}
			}),
			cashControls(year.endDate, year.endDate),
			proposeDepreciation(yearId),
			proposeLoanInterest(yearId),
			listReviews(yearId),
			proposeCutoff(yearId),
			proposeRelease(yearId),
			db().journalEntry.count({
				where: { fiscalYearId: yearId, sourceType: 'MANUAL', reversesId: null, reversedBy: null }
			})
		]);
	const interestLeft = interest.posted ? 0 : interest.rows.length;
	const depreciationLeft = depreciation.posted ? 0 : depreciation.accounts.length;
	const waitingCash = cash.entries.length + cash.exits.length + cash.unexplainedCounts.length;
	const cutoffLeft = cutoff.posted ? 0 : cutoff.prepaid.length + cutoff.vouchers.length;
	const releaseLeft = release.posted || release.totalCents === 0 ? 0 : release.rows.length;
	// In the order a year is closed: what is entered, then what the year owes, then the checks, then the lock
	return [
		{
			id: 'drafts',
			label: 'Aucune facture ou aucun devis en brouillon',
			ok: drafts === 0,
			detail: plural(drafts, 'brouillon', 'brouillons'),
			href: '/ventes'
		},
		{
			id: 'bank',
			label: 'Toutes les opérations bancaires de l’exercice sont traitées',
			ok: bank === 0,
			detail: plural(bank, 'opération à traiter', 'opérations à traiter'),
			href: '/traiter/banque'
		},
		{
			id: 'cash',
			label: 'La caisse est expliquée',
			ok: waitingCash === 0,
			detail: plural(waitingCash, 'mouvement à expliquer', 'mouvements à expliquer'),
			href: '/caisse/controles'
		},
		{
			id: 'cutoff',
			label: 'Les produits et charges de l’année sont régularisés',
			kind: 'advisory',
			ok: cutoffLeft === 0,
			detail: cutoff.posted
				? 'Régularisations passées, avec leur extourne.'
				: plural(cutoffLeft, 'ligne à régulariser', 'lignes à régulariser'),
			href: `/exports/regularisations?exercice=${yearId}`
		},
		{
			id: 'depreciation',
			label: 'Les dotations aux amortissements sont passées',
			ok: depreciationLeft === 0,
			detail: plural(depreciationLeft, 'catégorie à amortir', 'catégories à amortir'),
			href: `/exports/amortissements?exercice=${yearId}`
		},
		{
			id: 'interest',
			label: 'Les intérêts courus des emprunts sont passés',
			ok: interestLeft === 0,
			detail: plural(interestLeft, 'emprunt à régulariser', 'emprunts à régulariser'),
			href: `/exports/interets-courus?exercice=${yearId}`
		},
		{
			id: 'grants',
			label: 'La quote-part des subventions d’investissement est reprise',
			kind: 'advisory',
			ok: releaseLeft === 0,
			detail: release.posted
				? 'Reprise passée.'
				: plural(releaseLeft, 'subvention à reprendre', 'subventions à reprendre'),
			href: `/exports/subventions?exercice=${yearId}`
		},
		{
			id: 'manual',
			label: 'Écritures diverses : rien d’autre à saisir',
			kind: 'info',
			ok: true,
			detail:
				manual === 0
					? 'Aucune écriture saisie à la main cette année.'
					: `${manual} écriture${manual > 1 ? 's' : ''} saisie${manual > 1 ? 's' : ''} à la main.`,
			href: '/exports/od'
		},
		{
			id: 'review',
			label: 'Le cabinet a validé les comptes',
			ok: reviews.length > 0,
			detail: reviews[0]
				? `Validé par ${reviews[0].reviewer} le ${formatDate(reviews[0].reviewedOn)}.`
				: 'Aucune validation enregistrée. Un export provisoire est possible avant.',
			href: `/exports/validation?exercice=${yearId}`
		},
		{
			id: 'lock',
			label: 'Tous les mois sont verrouillés',
			ok: lockedUntil >= year.endDate,
			detail:
				lockedUntil >= year.endDate
					? `Verrouillé jusqu’au ${formatDate(lockedUntil)}.`
					: `Verrouillez jusqu’au ${formatDate(year.endDate)}.`,
			href: '/reglages/verrouillage'
		}
	];
}

export async function closeFiscalYear(yearId: number, confirmation: string) {
	const year = await db().fiscalYear.findUniqueOrThrow({ where: { id: yearId } });
	if (year.closed) throw new BusinessError('Cet exercice est déjà clôturé.');
	if (confirmation.trim() !== year.label) {
		throw new BusinessError(`Tapez « ${year.label} » pour confirmer la clôture.`);
	}
	const open = blocking(await closingChecklist(yearId));
	if (open.length) {
		throw new BusinessError(`Avant de clôturer : ${open.map((item) => item.label).join(' ; ')}.`);
	}
	return db().$transaction(async (tx) => {
		const lines = await tx.journalLine.findMany({
			where: { entry: { fiscalYearId: yearId } },
			select: { accountCode: true, debitCents: true, creditCents: true }
		});
		const net = new Map<string, number>();
		for (const line of lines) {
			net.set(
				line.accountCode,
				(net.get(line.accountCode) ?? 0) + line.debitCents - line.creditCents
			);
		}
		const opening = carryForward(
			[...net].map(([accountCode, netCents]) => ({ accountCode, netCents }))
		);
		const nextStart = addDays(year.endDate, 1);
		if (opening.length) {
			await post(
				tx,
				{
					journal: 'OD',
					date: nextStart,
					label: `Report à nouveau de l’exercice ${year.label}`,
					pieceRef: `AN-${year.label}`,
					pieceDate: nextStart,
					lines: opening
				},
				{ type: 'CARRYFORWARD', id: year.id },
				undefined,
				true
			);
		}
		await tx.fiscalYear.update({
			where: { id: yearId },
			data: { closed: true, closedAt: new Date() }
		});
		await recordActivity(tx, {
			action: 'CLOSE',
			entityType: 'FISCALYEAR',
			entityId: yearId,
			detail: `Clôture de l’exercice ${year.label}`
		});
	});
}
