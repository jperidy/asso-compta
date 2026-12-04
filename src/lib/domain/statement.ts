export const roles = {
	REVENUE: 'Chiffre d’affaires',
	DIRECT_COST: 'Achats et coûts directs',
	EXTERNAL_COST: 'Autres charges externes',
	OTHER_INCOME: 'Autres produits',
	SUBSIDY: 'Subventions d’exploitation',
	STAFF: 'Charges de personnel',
	DEPRECIATION: 'Dotations aux amortissements',
	GRANT_RELEASE: 'Quote-part de subventions d’investissement',
	FINANCIAL_INCOME: 'Produits financiers',
	FINANCIAL_COST: 'Charges financières',
	EXCEPTIONAL: 'Résultat exceptionnel',
	INVESTMENT: 'Investissements',
	INVESTMENT_GRANT: 'Subventions d’investissement encaissées',
	LOAN_REPAYMENT: 'Remboursement d’emprunts',
	LOAN: 'Emprunts encaissés',
	OTHER_CASH: 'Autres mouvements de trésorerie'
} as const;

export type Role = keyof typeof roles;

export const roleNames = Object.keys(roles) as [Role, ...Role[]];

/** Booked by the accountant only: these never appear on a bank statement */
export const isNonCash = (role: Role) => role === 'DEPRECIATION' || role === 'GRANT_RELEASE';

export const columns = [
	'previous',
	'previousToDate',
	'budget',
	'toDate',
	'forecast',
	'next'
] as const;

export type Values = Record<(typeof columns)[number], number>;

const zero = (): Values => ({
	previous: 0,
	previousToDate: 0,
	budget: 0,
	toDate: 0,
	forecast: 0,
	next: 0
});

export const sumValues = (list: Values[]) =>
	list.reduce((total, values) => {
		for (const column of columns) total[column] += values[column];
		return total;
	}, zero());

export type TotalKey =
	'margin' | 'addedValue' | 'ebe' | 'operating' | 'current' | 'net' | 'selfFinancing' | 'cash';

type Step = { roles: Role[] } | { total: TotalKey; label: string; help: string };

/** The cascade of a French income statement, then from the result to the treasury */
const steps: Step[] = [
	{ roles: ['REVENUE', 'DIRECT_COST'] },
	{ total: 'margin', label: 'Marge brute', help: 'Chiffre d’affaires moins coûts directs.' },
	{ roles: ['EXTERNAL_COST', 'OTHER_INCOME'] },
	{ total: 'addedValue', label: 'Valeur ajoutée', help: 'Marge moins les autres charges.' },
	{ roles: ['SUBSIDY', 'STAFF'] },
	{
		total: 'ebe',
		label: 'Excédent brut d’exploitation (EBE)',
		help: 'Ce que l’activité dégage une fois payés salaires, achats et frais.'
	},
	{ roles: ['DEPRECIATION', 'GRANT_RELEASE'] },
	{ total: 'operating', label: 'Résultat d’exploitation', help: 'EBE moins l’usure du matériel.' },
	{ roles: ['FINANCIAL_INCOME', 'FINANCIAL_COST'] },
	{ total: 'current', label: 'Résultat courant', help: 'Avec les intérêts reçus et payés.' },
	{ roles: ['EXCEPTIONAL'] },
	{ total: 'net', label: 'Résultat net', help: 'Excédent ou déficit de l’année.' },
	{
		total: 'selfFinancing',
		label: 'Capacité d’autofinancement (CAF)',
		help: 'Résultat net sans les amortissements ni la quote-part, qui ne sont pas payés.'
	},
	{ roles: ['INVESTMENT', 'INVESTMENT_GRANT', 'LOAN_REPAYMENT', 'LOAN', 'OTHER_CASH'] },
	{
		total: 'cash',
		label: 'Variation de trésorerie',
		help: 'Ce que les comptes gagnent ou perdent.'
	}
];

export function incomeStatement<Row extends Values & { role: Role }>(rows: Row[]) {
	const totals = {} as Record<TotalKey, Values>;
	let result = zero();
	let cash = zero();
	let nonCash = zero();
	const blocks = steps.map((step) => {
		if ('roles' in step) {
			const groups = step.roles
				.map((role) => {
					const own = rows.filter((row) => row.role === role);
					return { role, label: roles[role], rows: own, values: sumValues(own) };
				})
				.filter((group) => group.rows.length);
			const added = sumValues(groups.map((g) => g.values));
			result = sumValues([result, added]);
			cash = sumValues([cash, added]);
			const unpaid = sumValues(groups.filter((g) => isNonCash(g.role)).map((g) => g.values));
			nonCash = sumValues([nonCash, unpaid]);
			return { kind: 'groups' as const, groups };
		}
		let values = result;
		if (step.total === 'selfFinancing' || step.total === 'cash') {
			// Remove what is booked but never paid
			values = { ...cash };
			for (const column of columns) values[column] -= nonCash[column];
		}
		totals[step.total] = values;
		return { kind: 'total' as const, key: step.total, label: step.label, help: step.help, values };
	});
	return { blocks, totals, revenue: sumValues(rows.filter((r) => r.role === 'REVENUE')) };
}

/** What moves the EBE from one year to the other, biggest effect first */
export function ebeBridge<Row extends Values & { role: Role }>(rows: Row[]) {
	const operating: Role[] = [
		'REVENUE',
		'DIRECT_COST',
		'EXTERNAL_COST',
		'OTHER_INCOME',
		'SUBSIDY',
		'STAFF'
	];
	return operating
		.map((role) => {
			const own = sumValues(rows.filter((row) => row.role === role));
			return { role, label: roles[role], deltaCents: own.forecast - own.previous };
		})
		.filter((step) => step.deltaCents)
		.sort((a, b) => Math.abs(b.deltaCents) - Math.abs(a.deltaCents));
}
