import { formatDate } from '#lib/domain/dates';
import { grantLines, grantRelease } from '#lib/domain/grants';
import { db } from '../db';
import { BusinessError } from '../errors';
import { post, reverseSource } from './ledger';

const source = (yearId: number) => ({ type: 'GRANT_RELEASE', id: yearId });

export const listGrants = () => db().investmentGrant.findMany({ orderBy: { startDate: 'asc' } });

export async function addGrant(input: {
	label: string;
	amountCents: number;
	startDate: string;
	years: number;
}) {
	if (input.amountCents <= 0) throw new BusinessError('Le montant doit être positif.');
	if (input.years < 1 || input.years > 50)
		throw new BusinessError('Indiquez une durée de 1 à 50 ans.');
	return db().investmentGrant.create({ data: input });
}

export async function proposeRelease(yearId: number) {
	const year = await db().fiscalYear.findUniqueOrThrow({ where: { id: yearId } });
	const grants = await listGrants();
	const rows = grants.map((grant) => ({
		...grant,
		releaseCents: grantRelease(grant, year.startDate, year.endDate)
	}));
	const posted = await db().journalEntry.count({
		where: { sourceType: 'GRANT_RELEASE', sourceId: yearId, reversesId: null, reversedBy: null }
	});
	return {
		year,
		rows,
		totalCents: rows.reduce((sum, row) => sum + row.releaseCents, 0),
		posted: posted > 0
	};
}

export async function postRelease(yearId: number) {
	const proposal = await proposeRelease(yearId);
	const { year } = proposal;
	if (year.closed) throw new BusinessError(`L’exercice ${year.label} est clôturé.`);
	if (proposal.posted) throw new BusinessError('La reprise de cet exercice est déjà passée.');
	const lines = grantLines(proposal.totalCents);
	if (!lines.length) throw new BusinessError('Aucune subvention à reprendre.');
	return db().$transaction((tx) =>
		post(
			tx,
			{
				journal: 'OD',
				date: year.endDate,
				label: `Quote-part de subventions d’investissement au ${formatDate(year.endDate)}`,
				pieceRef: `SUB-${year.label}`,
				pieceDate: year.endDate,
				lines
			},
			source(yearId)
		)
	);
}

export const cancelRelease = (yearId: number) =>
	db().$transaction((tx) => reverseSource(tx, source(yearId), ['OD']));
