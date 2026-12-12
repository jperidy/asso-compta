import { formatEuros } from './money';
import { operatingRoles, roles, type Role, type TotalKey, type Values } from './statement';

export interface Step {
	label: string;
	cents: number;
	/** A total starts from zero, a change from where the previous step ended */
	total?: boolean;
}

export interface Bar extends Step {
	/** Percentages of the common scale */
	left: number;
	width: number;
}

export function waterfall(steps: Step[]) {
	let level = 0;
	const spans = steps.map((step) => {
		const from = step.total ? 0 : level;
		level = step.total ? step.cents : level + step.cents;
		return [Math.min(from, level), Math.max(from, level)] as const;
	});
	const low = Math.min(0, ...spans.map((s) => s[0]));
	const high = Math.max(0, ...spans.map((s) => s[1]));
	const size = high - low || 1;
	const percent = (cents: number) => ((cents - low) / size) * 100;
	const bars: Bar[] = steps.map((step, index) => ({
		...step,
		left: percent(spans[index]![0]),
		width: percent(spans[index]![1]) - percent(spans[index]![0])
	}));
	return { bars, zero: percent(0) };
}

type Column = keyof Values;
type Rows = (Values & { role: Role; id: number })[];

const sumOf = (rows: Rows, column: Column, ...of: Role[]) =>
	rows.reduce((sum, row) => (of.includes(row.role) ? sum + row[column] : sum), 0);

const changes = (list: [string, number][]): Step[] =>
	list.filter(([, cents]) => cents).map(([label, cents]) => ({ label, cents }));

/** From the turnover to the net result, through the EBE */
export function resultSteps(rows: Rows, column: Column): Step[] {
	const own = (...of: Role[]) => sumOf(rows, column, ...of);
	const ebe = own('REVENUE', ...operatingRoles);
	const operating = ebe + own('DEPRECIATION', 'GRANT_RELEASE');
	const net = operating + own('FINANCIAL_INCOME', 'FINANCIAL_COST', 'EXCEPTIONAL');
	return [
		{ label: roles.REVENUE, cents: own('REVENUE'), total: true },
		...changes(operatingRoles.map((role) => [roles[role], own(role)])),
		{ label: 'EBE', cents: ebe, total: true },
		...changes([
			['Amortissements (usure du matériel)', own('DEPRECIATION')],
			[roles.GRANT_RELEASE, own('GRANT_RELEASE')]
		]),
		{ label: 'Résultat d’exploitation', cents: operating, total: true },
		...changes([
			['Résultat financier', own('FINANCIAL_INCOME', 'FINANCIAL_COST')],
			[roles.EXCEPTIONAL, own('EXCEPTIONAL')]
		]),
		{ label: 'Résultat net', cents: net, total: true }
	];
}

export function ebeSteps(rows: Rows, year: number): Step[] {
	const all: Role[] = ['REVENUE', ...operatingRoles];
	return [
		{ label: `EBE ${year - 1}`, cents: sumOf(rows, 'previous', ...all), total: true },
		...changes(
			all.map((role) => [
				roles[role],
				sumOf(rows, 'forecast', role) - sumOf(rows, 'previous', role)
			])
		),
		{ label: `EBE ${year}`, cents: sumOf(rows, 'forecast', ...all), total: true }
	];
}

/** From the money held on 1 January to the money held on 31 December */
export function cashSteps(
	rows: Rows,
	totals: Record<TotalKey, Values>,
	column: Column,
	startCents: number,
	endCents: number
): Step[] {
	const sorted = rows.filter((row) => row.id !== 0);
	const unsorted = rows.filter((row) => row.id === 0).reduce((s, row) => s + row[column], 0);
	const gap = endCents - startCents - totals.cash[column];
	return [
		{ label: 'Trésorerie au 01/01', cents: startCents, total: true },
		...changes([
			['CAF (ce que dégage l’activité)', totals.selfFinancing[column]],
			...(['INVESTMENT', 'INVESTMENT_GRANT', 'LOAN_REPAYMENT', 'LOAN', 'OTHER_CASH'] as const).map(
				(role): [string, number] => [roles[role], sumOf(sorted, column, role)]
			),
			['Opérations sans poste', unsorted],
			['Écart avec les soldes bancaires', gap]
		]),
		{ label: 'Trésorerie au 31/12', cents: endCents, total: true }
	];
}

export function change(cents: number, previousCents: number) {
	// A share of nothing or of a loss means nothing
	if (previousCents <= 0) return null;
	return Math.round(((cents - previousCents) / previousCents) * 100);
}

const signed = (cents: number) => `${cents > 0 ? '+' : ''}${formatEuros(cents)}`;

export function compare(cents: number, previousCents: number, previousYear: number) {
	const delta = cents - previousCents;
	if (!delta) return `stable par rapport à ${previousYear}`;
	const percent = change(cents, previousCents);
	const share = percent ? `, soit ${percent > 0 ? '+' : ''}${percent} %` : '';
	return `${signed(delta)} par rapport à ${previousYear}${share}`;
}

export const resultWord = (cents: number) =>
	cents > 0 ? 'excédent' : cents < 0 ? 'déficit' : 'équilibre';

export interface YearRoles {
	year: number;
	/** Shown instead of the year, when a year has both a budget and a forecast */
	label?: string;
	forecast: boolean;
	partial: boolean;
	roleSums: Partial<Record<Role, number>>;
	unclassifiedCents: number;
}

export const hundredParts = [
	'Salaires et charges',
	'Achats et coûts directs',
	'Autres charges externes',
	'Dépenses non classées',
	'Ce qu’il reste (EBE)'
] as const;

/** Where 100 € of income go: each amount is the number of cents out of 10 000 */
export function hundred(point: YearRoles) {
	const own = (role: Role) => point.roleSums[role] ?? 0;
	const incomeCents = own('REVENUE') + own('SUBSIDY') + own('OTHER_INCOME');
	if (incomeCents <= 0) return null;
	const share = (cents: number) => Math.round((-cents / incomeCents) * 10_000);
	const spent = [
		share(own('STAFF')),
		share(own('DIRECT_COST')),
		share(own('EXTERNAL_COST')),
		share(point.unclassifiedCents)
	];
	const left = 10_000 - spent.reduce((sum, cents) => sum + cents, 0);
	return {
		year: point.year,
		label: point.label,
		forecast: point.forecast,
		partial: point.partial,
		incomeCents,
		values: [...spent, left]
	};
}
