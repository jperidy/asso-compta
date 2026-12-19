import { fiscalYearBounds } from '#lib/domain/dates';
import {
	movementNames,
	movementOf,
	proposeMatch,
	type Candidate,
	type Movement,
	type Piece,
	type RegisterLine
} from '#lib/domain/register';
import { db } from '../db';
import { BusinessError } from '../errors';
import { writeWorkbook, type Sheet, type Tone } from '../exports/xlsx';
import { assetSchedule } from './inventory';

const frenchDate = (date: string) => (date ? date.split('-').reverse().join('/') : '');
const euros = (cents: number) => cents / 100;

/** The values of the inventory a register line may be matched with */
export async function candidates(): Promise<Candidate[]> {
	const lines = await db().assetLine.findMany({ orderBy: [{ date: 'asc' }, { id: 'asc' }] });
	return lines.map(({ id, accountCode, label, date, amountCents }) => ({
		id,
		accountCode,
		label,
		date,
		amountCents
	}));
}

/** What to propose for each line of a register read from a file; lines already matched keep their match */
export async function proposeRegister(lines: RegisterLine[]) {
	const [options, known] = await Promise.all([
		candidates(),
		db().externalAsset.findMany({
			where: { reference: { in: lines.map((line) => line.reference) } }
		})
	]);
	const linked = new Map(known.map((each) => [each.reference, each.assetLineId]));
	return {
		options,
		proposals: lines.map((line) => {
			const before = linked.get(line.reference);
			if (before) return { line, id: before, confidence: 'exact' as const, known: true };
			return { line, ...proposeMatch(line, options), known: false };
		})
	};
}

export interface RegisterEntry extends RegisterLine {
	assetLineId: number | null;
}

/** Keeps the register of the other party, each line with the value it matches, or none */
export async function saveRegister(entries: RegisterEntry[]) {
	if (!entries.length) throw new BusinessError('Le fichier ne contient aucune ligne.');
	const ids = new Set(
		(await db().assetLine.findMany({ select: { id: true } })).map((line) => line.id)
	);
	if (entries.some((entry) => entry.assetLineId && !ids.has(entry.assetLineId))) {
		throw new BusinessError('Une valeur de l’inventaire n’existe plus.');
	}
	await db().$transaction(async (tx) => {
		for (const entry of entries) {
			const data = {
				accountCode: entry.accountCode,
				label: entry.label,
				date: entry.date,
				amountCents: entry.amountCents,
				assetLineId: entry.assetLineId
			};
			await tx.externalAsset.upsert({
				where: { reference: entry.reference },
				create: { reference: entry.reference, ...data },
				update: data
			});
		}
	});
	return entries.length;
}

export async function registerState() {
	const [total, unmatched] = await Promise.all([
		db().externalAsset.count(),
		db().externalAsset.count({ where: { assetLineId: null } })
	]);
	return { total, unmatched };
}

const toneOf: Record<Movement, Tone> = {
	unchanged: 'plain',
	added: 'added',
	removed: 'removed',
	'added-removed': 'removed',
	'partly-removed': 'check',
	'removed-before': 'removed'
};

/**
 * The inventory of fixed assets for a fiscal year, to hand to the accountant: each value with its
 * reference in their register, and what happened to it (added, scrapped or sold), then the lines of
 * their register with nothing matching.
 */
export async function inventoryWorkbook(year: number) {
	const organization = await db().organization.findUnique({ where: { id: 1 } });
	const startMonth = organization?.fiscalYearStartMonth ?? 1;
	const bounds = fiscalYearBounds(`${year}-${String(startMonth).padStart(2, '0')}-01`, startMonth);
	const { rows } = await assetSchedule(year);
	const equipmentIds = [
		...new Set(rows.flatMap((row) => row.shares.map((share) => share.equipmentId)))
	];
	const [events, externals] = await Promise.all([
		db().equipmentEvent.findMany({
			where: { kind: 'DISPOSAL', planned: false, equipmentId: { in: equipmentIds } }
		}),
		db().externalAsset.findMany({ orderBy: { reference: 'asc' } })
	]);
	const disposals = new Map<number, { date: string; reason: string }>();
	for (const event of events) {
		const before = disposals.get(event.equipmentId);
		if (!before || event.date > before.date) {
			disposals.set(event.equipmentId, { date: event.date, reason: event.label });
		}
	}
	const references = new Map<number, string[]>();
	for (const each of externals) {
		if (each.assetLineId) {
			references.set(each.assetLineId, [
				...(references.get(each.assetLineId) ?? []),
				each.reference
			]);
		}
	}

	const lines = rows.map((row) => {
		const pieces: Piece[] = row.shares.map(({ equipment, equipmentId }) => ({
			disposed: equipment.state === 'DISPOSED',
			disposalDate: disposals.get(equipmentId)?.date ?? '',
			reason: disposals.get(equipmentId)?.reason ?? ''
		}));
		const movement = movementOf(row, pieces, bounds);
		const fiches = row.shares.map((share) => share.equipment.reference).join(', ');
		return {
			row,
			movement,
			tone: toneOf[movement.kind],
			cells: [
				(references.get(row.id) ?? []).join(', '),
				movementNames[movement.kind],
				frenchDate(movement.date),
				movement.reason,
				row.accountCode,
				row.label,
				frenchDate(row.date),
				row.years,
				euros(row.amountCents),
				euros(row.cumulatedCents - row.yearCents),
				euros(row.yearCents),
				euros(row.cumulatedCents),
				euros(row.netCents),
				fiches,
				row.reference ?? ''
			]
		};
	});

	const header = [
		'Référence du cabinet',
		'Mouvement',
		'Date de sortie',
		'Motif de sortie',
		'Compte',
		'Libellé',
		'Date d’acquisition',
		'Durée (années)',
		'Valeur d’origine',
		'Amortissements antérieurs',
		'Dotation de l’exercice',
		'Amortissements cumulés',
		'Valeur nette',
		'Fiches de matériel',
		'Référence interne'
	];
	const widths = [16, 24, 13, 24, 11, 44, 14, 10, 14, 16, 14, 14, 14, 24, 14];
	const money = [8, 9, 10, 11, 12];
	const inventory: Sheet = {
		name: 'Inventaire',
		header,
		widths,
		money,
		rows: lines.map(({ tone, cells }) => ({ tone, cells }))
	};
	const only = (kinds: Movement[], name: string): Sheet => ({
		name,
		header,
		widths,
		money,
		rows: lines
			.filter((line) => kinds.includes(line.movement.kind))
			.map(({ tone, cells }) => ({ tone, cells }))
	});

	const checks: Sheet['rows'] = [
		...externals
			.filter((each) => !each.assetLineId)
			.map((each) => ({
				tone: 'check' as Tone,
				cells: [
					'Ligne du cabinet sans équivalent dans l’inventaire',
					each.reference,
					each.accountCode,
					each.label,
					frenchDate(each.date),
					euros(each.amountCents)
				]
			})),
		...(externals.length
			? lines
					.filter((line) => !references.has(line.row.id))
					.map((line) => ({
						tone: 'check' as Tone,
						cells: [
							'Valeur de l’inventaire absente du fichier du cabinet',
							'',
							line.row.accountCode,
							line.row.label,
							frenchDate(line.row.date),
							euros(line.row.amountCents)
						]
					}))
			: [])
	];

	const legend: Sheet = {
		name: 'Légende',
		header: ['Terme', 'Sens'],
		widths: [34, 90],
		rows: [
			['Exercice', `Du ${frenchDate(bounds.startDate)} au ${frenchDate(bounds.endDate)}`],
			[
				'Référence du cabinet',
				'Numéro de la ligne dans le registre du cabinet, quand le rapprochement a été fait.'
			],
			[
				'Ajouté dans l’exercice',
				'Valeur dont la date d’acquisition tombe dans l’exercice (en vert).'
			],
			[
				'Sorti dans l’exercice',
				'Tout le matériel de la valeur est sorti du parc (rebut, vente…) dans l’exercice (en rouge).'
			],
			[
				'Sorti avant l’exercice',
				'Sortie constatée avant le début de l’exercice : la ligne peut être retirée du registre.'
			],
			['Sorti en partie', 'Une partie seulement du matériel de la valeur est sortie (en jaune).'],
			['À vérifier', 'Lignes des deux inventaires qui ne se correspondent pas.'],
			[
				'Amortissements',
				'Calcul linéaire indicatif, au prorata des jours la première année : les comptes du cabinet font foi.'
			]
		].map((cells) => ({ cells }))
	};

	const sheets: Sheet[] = [
		inventory,
		only(['added', 'added-removed'], 'Entrées'),
		only(['removed', 'added-removed', 'partly-removed', 'removed-before'], 'Sorties'),
		{
			name: 'À vérifier',
			header: ['Constat', 'Référence du cabinet', 'Compte', 'Libellé', 'Date', 'Valeur'],
			widths: [48, 18, 11, 44, 12, 12],
			money: [5],
			rows: checks
		},
		legend
	];
	return { content: writeWorkbook(sheets), label: bounds.label };
}
