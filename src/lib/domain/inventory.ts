import { parseCsvRecords } from './csv';
import { addDays, fiscalYearBounds, formatDate, isIsoDate } from './dates';
import { parseHundredths, toDecimalString } from './money';
import { matchesText } from './search';

export const equipmentStates = {
	IN_SERVICE: 'En service',
	OUT_OF_SERVICE: 'Hors service',
	DISPOSED: 'Sorti du parc'
} as const;

export const eventKinds = {
	REPAIR: 'Réparation',
	MAINTENANCE: 'Entretien',
	CHECK: 'Contrôle',
	DISPOSAL: 'Mise au rebut ou vente',
	OTHER: 'Autre'
} as const;

/** What can be planned ahead: a disposal is only noted once done */
export const plannedKinds = {
	MAINTENANCE: eventKinds.MAINTENANCE,
	CHECK: eventKinds.CHECK,
	REPAIR: eventKinds.REPAIR,
	OTHER: eventKinds.OTHER
} as const;

export type EquipmentState = keyof typeof equipmentStates;

/** The name given to an ensemble nobody named: its records' names, to be renamed later */
export function assemblyName(names: string[], maximum = 80) {
	const joined = names
		.map((name) => name.trim())
		.filter(Boolean)
		.join(' + ');
	return joined.length > maximum ? `${joined.slice(0, maximum - 1).trimEnd()}…` : joined;
}

/** Value of the single field which picks a category, or one of its fleets */
export const classKey = (item: { categoryId: number | null; fleetId: number | null }) =>
	item.fleetId ? `f${item.fleetId}` : item.categoryId ? `c${item.categoryId}` : '';

export const classLabel = (item: {
	category: { name: string } | null;
	fleet: { name: string } | null;
}) => [item.category?.name, item.fleet?.name].filter(Boolean).join(' · ');

export interface Depreciable {
	date: string;
	amountCents: number;
	years: number;
}

const days = (from: string, to: string) =>
	Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/**
 * Straight line from the date given, the first year in proportion to its days over 365.
 * `year` is the calendar year in which the fiscal year starts.
 */
export function depreciatedAt(line: Depreciable, year: number, startMonth = 1) {
	if (!line.years || !line.date) return 0;
	const first = fiscalYearBounds(line.date, startMonth);
	const elapsed = year - Number(first.startDate.slice(0, 4));
	if (elapsed < 0) return 0;
	const firstShare = Math.min(1, days(line.date, addDays(first.endDate, 1)) / 365);
	const cumulated = Math.round((line.amountCents * (firstShare + elapsed)) / line.years);
	return Math.min(line.amountCents, cumulated);
}

export function depreciation(line: Depreciable, year: number, startMonth = 1) {
	const before = depreciatedAt(line, year - 1, startMonth);
	const after = depreciatedAt(line, year, startMonth);
	const bought = !line.date || Number(fiscalYearBounds(line.date, startMonth).label.slice(0, 4));
	const held = bought === true || bought <= year;
	return {
		yearCents: after - before,
		cumulatedCents: after,
		netCents: held ? line.amountCents - after : 0,
		held
	};
}

/** Equal parts which add up to the whole: the first ones take the remaining cents */
export function splitCents(amountCents: number, parts: number) {
	const sign = Math.sign(amountCents) || 1;
	const absolute = Math.abs(amountCents);
	const base = Math.floor(absolute / parts);
	return Array.from(
		{ length: parts },
		(_, index) => sign * (base + (index < absolute % parts ? 1 : 0))
	);
}

/** Parts proportional to the weights, which add up to the whole: the first ones take the remaining cents */
export function splitByWeights(amountCents: number, weights: number[]) {
	const total = weights.reduce((sum, weight) => sum + weight, 0);
	if (total <= 0) return splitCents(amountCents, weights.length);
	const sign = Math.sign(amountCents) || 1;
	const absolute = Math.abs(amountCents);
	const parts = weights.map((weight) => Math.floor((absolute * weight) / total));
	let left = absolute - parts.reduce((sum, part) => sum + part, 0);
	for (let index = 0; left > 0; index = (index + 1) % parts.length) {
		if (weights[index]! > 0) {
			parts[index]! += 1;
			left -= 1;
		}
	}
	return parts.map((part) => sign * part);
}

/**
 * Share of one item in an amount covering several, in the order of their identifiers: equal, or
 * proportional to the amounts chosen for each (`chosen`, by identifier) when every item has one.
 */
export function shareOf(
	amountCents: number,
	equipmentIds: number[],
	equipmentId: number,
	chosen?: ReadonlyMap<number, number | null>
) {
	const sorted = [...equipmentIds].sort((a, b) => a - b);
	const index = sorted.indexOf(equipmentId);
	if (index < 0) return 0;
	const weights = sorted.map((id) => chosen?.get(id));
	if (weights.every((weight): weight is number => typeof weight === 'number')) {
		return splitByWeights(amountCents, weights)[index]!;
	}
	return splitCents(amountCents, sorted.length)[index]!;
}

/** How far the amounts chosen for several items are from the whole: 0 when they add up */
export const shareGap = (amountCents: number, chosen: number[]) =>
	chosen.reduce((sum, cents) => sum + cents, 0) - amountCents;

/** How far ahead an operation is announced */
export const dueSoonDays = 30;

export function dueStatus(dueDate: string, today: string) {
	if (!dueDate) return null;
	if (dueDate < today) return 'late' as const;
	return dueDate <= addDays(today, dueSoonDays) ? ('soon' as const) : null;
}

/** Something still to do on a record: a planned operation, or its own due date */
export interface Operation {
	equipmentId: number;
	equipment: string;
	group: string;
	/** Null for the due date of the record itself */
	eventId: number | null;
	kind: string;
	label: string;
	date: string;
	/** The team action that follows it */
	action?: { id: number; responsible: string } | null;
}

export const operationStatus = (date: string, today: string) =>
	date < today ? ('late' as const) : date <= addDays(today, dueSoonDays) ? 'soon' : 'later';

/** The same operation on the same day over several records reads as one line */
export function groupOperations(operations: Operation[]) {
	const groups = new Map<string, Operation[]>();
	for (const operation of operations) {
		const key = JSON.stringify([operation.date, operation.kind, operation.label]);
		groups.set(key, [...(groups.get(key) ?? []), operation]);
	}
	return [...groups].map(([key, items]) => ({ ...items[0]!, key, items }));
}

export function countOperations(operations: Operation[], today: string) {
	const late = operations.filter((each) => each.date < today).length;
	return { late, soon: operations.length - late };
}

/** How many records of each kind (hull, sail…) a group holds; empty until at least one record has a kind */
export function countKinds(items: { kind: string }[]) {
	const counts = new Map<string, number>();
	for (const item of items) {
		const kind = item.kind.trim().toLowerCase();
		counts.set(kind, (counts.get(kind) ?? 0) + 1);
	}
	if (![...counts.keys()].some(Boolean)) return [];
	return [...counts]
		.map(([kind, count]) => ({ kind: kind || 'sans type', count }))
		.sort((a, b) => b.count - a.count || a.kind.localeCompare(b.kind, 'fr'));
}

/** Years over which the records of a group were acquired */
export function acquisitionYears(dates: string[]) {
	const years = [...new Set(dates.filter(Boolean).map((date) => date.slice(0, 4)))].sort();
	return years.length > 1 ? `${years[0]} – ${years.at(-1)}` : (years[0] ?? '');
}

export const equipmentColumns = [
	'Référence',
	'Désignation',
	'Famille',
	'Parc',
	'Ensemble',
	'Quantité',
	'État',
	'Numéro de série',
	'Emplacement',
	'Date d’acquisition',
	'Échéance',
	'Observations'
] as const;

export const valueColumns = [
	'Référence',
	'Libellé',
	'Catégorie',
	'Date',
	'Montant',
	'Durée',
	'Compte',
	'Fiches',
	'Dépense',
	'Observations'
] as const;

/** ISO or French date; empty stays empty */
function readDate(value: string, where: string) {
	if (!value) return '';
	const french = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
	const date = french ? `${french[3]}-${french[2]}-${french[1]}` : value;
	if (!isIsoDate(date)) throw new Error(`${where} : date « ${value} » invalide.`);
	return date;
}

/** The database holds no longer text: better refused here with the line at fault */
function fit(value: string, where: string, maximum = 190) {
	if (value.length > maximum) {
		throw new Error(`${where} : « ${value.slice(0, 30)}… » dépasse ${maximum} caractères.`);
	}
	return value;
}

function readCount(value: string, fallback: number, where: string, minimum = 0) {
	if (!value) return fallback;
	if (!/^\d{1,5}$/.test(value) || Number(value) < minimum)
		throw new Error(`${where} : nombre « ${value} » invalide.`);
	return Number(value);
}

function readState(value: string, where: string): EquipmentState {
	if (!value) return 'IN_SERVICE';
	const state = Object.entries(equipmentStates).find(
		([, label]) => label.toLowerCase() === value.toLowerCase()
	)?.[0];
	if (!state) {
		throw new Error(
			`${where} : état « ${value} » inconnu (${Object.values(equipmentStates).join(', ')}).`
		);
	}
	return state as EquipmentState;
}

function unique(references: string[], file: string) {
	const twice = references.find((reference, index) => references.indexOf(reference) !== index);
	if (twice) throw new Error(`${file} : la référence « ${twice} » figure deux fois.`);
}

export function readEquipmentCsv(content: string) {
	if (/(^|;)Fait partie de(;|\r?\n|$)/.test(content.split('\n')[0] ?? '')) {
		throw new Error(
			'La colonne « Fait partie de » est devenue « Ensemble » : indiquez-y le nom de l’ensemble (le même pour les équipements qu’il regroupe).'
		);
	}
	const rows = parseCsvRecords(content, [...equipmentColumns]).map((row, index) => {
		const where = `Matériel, ligne ${index + 2}`;
		if (!row.Référence || !row.Désignation) {
			throw new Error(`${where} : la référence et la désignation sont obligatoires.`);
		}
		if (row.Parc && !row.Famille) {
			throw new Error(`${where} : un parc demande une famille.`);
		}
		return {
			reference: fit(row.Référence, where),
			name: fit(row.Désignation, where, 450),
			category: fit(row.Famille, where),
			fleet: fit(row.Parc, where),
			assembly: fit(row.Ensemble, where, 450),
			quantity: readCount(row.Quantité, 1, where, 1),
			state: readState(row.État, where),
			serialNumber: fit(row['Numéro de série'], where),
			location: fit(row.Emplacement, where),
			acquisitionDate: readDate(row['Date d’acquisition'], where),
			dueDate: readDate(row.Échéance, where),
			notes: fit(row.Observations, where, 2000)
		};
	});
	unique(
		rows.map((row) => row.reference),
		'Matériel'
	);
	return rows;
}

export function readValueCsv(content: string) {
	const rows = parseCsvRecords(content, [...valueColumns]).map((row, index) => {
		const where = `Valeurs, ligne ${index + 2}`;
		const amountCents = parseHundredths(row.Montant);
		if (amountCents !== null && Math.abs(amountCents) > 2_000_000_000) {
			throw new Error(`${where} : montant trop grand.`);
		}
		if (!row.Référence || !row.Libellé || amountCents === null) {
			throw new Error(`${where} : la référence, le libellé et le montant sont obligatoires.`);
		}
		return {
			reference: fit(row.Référence, where),
			label: fit(row.Libellé, where, 450),
			family: fit(row.Catégorie, where),
			date: readDate(row.Date, where),
			amountCents,
			years: readCount(row.Durée, 0, where),
			accountCode: fit(row.Compte, where),
			equipment: row.Fiches.split(',')
				.map((reference) => reference.trim())
				.filter(Boolean),
			purchase: fit(row.Dépense, where),
			notes: fit(row.Observations, where, 2000)
		};
	});
	unique(
		rows.map((row) => row.reference),
		'Valeurs'
	);
	return rows;
}

export interface Invoice {
	date: string;
	label: string;
	party: string;
	reference: string;
	amountCents: number;
}

/** Words and amounts typed by hand: "voile 2022", "1 250", "1250.00" */
export function findInvoices<T extends Invoice>(
	invoices: T[],
	{ query = '', year, amountCents }: { query?: string; year?: number; amountCents?: number }
): T[] {
	const typed = query.replace(/(\d)\s+(?=\d{3}(?!\d))/g, '$1').replace(/(\d)\.(?=\d)/g, '$1,');
	return invoices
		.filter((invoice) => !year || invoice.date.startsWith(`${year}-`))
		.filter((invoice) =>
			matchesText(
				typed,
				invoice.label,
				invoice.party,
				invoice.reference,
				toDecimalString(invoice.amountCents),
				formatDate(invoice.date)
			)
		)
		.sort(
			(a, b) =>
				Number(b.amountCents === amountCents) - Number(a.amountCents === amountCents) ||
				b.date.localeCompare(a.date)
		);
}

/** What a record still lacks to be complete: a person on the floor can fill these in */
export function missingDetails(item: {
	serialNumber: string;
	photoId: number | null;
	state: string;
}) {
	if (item.state === 'DISPOSED') return [];
	return [
		...(item.serialNumber.trim() ? [] : ['numéro de série']),
		...(item.photoId === null ? ['photo'] : [])
	];
}

/** Named one by one when few, otherwise the first ones and how many are left */
export function shortList(names: string[], shown = 3) {
	const left = names.length - shown;
	return left > 1 ? `${names.slice(0, shown).join(', ')} et ${left} autres` : names.join(', ');
}

/** The parks, ensembles and families these records make up entirely, the largest first, and the rest */
export function wholeGroups(ids: number[], groups: { label: string; ids: number[] }[]) {
	const left = new Set(ids);
	const whole: string[] = [];
	for (const group of [...groups].sort((a, b) => b.ids.length - a.ids.length)) {
		if (group.ids.length < 2 || !group.ids.every((id) => left.has(id))) continue;
		whole.push(group.label);
		for (const id of group.ids) left.delete(id);
	}
	return { whole, rest: [...left] };
}
