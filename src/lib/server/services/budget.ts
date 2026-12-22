import {
	comparableYears,
	elapsedMonths,
	expectedRemainder,
	forecast,
	sameDayLastYear,
	type Estimate,
	type ForecastMethod
} from '#lib/domain/budget';
import { accounts } from '#lib/domain/accounting';
import { loanSplit } from '#lib/domain/bank';
import { funderOf, funderWords, funding, type Subsidy } from '#lib/domain/funders';
import { incomeStatement, isNonCash, type Role } from '#lib/domain/statement';
import { today } from '#lib/domain/dates';
import { db } from '../db';
import { BusinessError } from '../errors';
import { overview } from './bank';
import { orderedRevenue } from './revenue';

export const listBudgetLines = () =>
	db().budgetLine.findMany({ orderBy: [{ position: 'asc' }, { id: 'asc' }] });

export interface BudgetLineInput {
	name: string;
	section: string;
	role: Role;
	method: ForecastMethod;
}

export async function saveBudgetLine(input: BudgetLineInput, id?: number) {
	const duplicate = await db().budgetLine.findFirst({
		where: { name: input.name, NOT: id ? { id } : undefined }
	});
	if (duplicate) throw new BusinessError('Un poste porte déjà ce nom.');
	if (id) return db().budgetLine.update({ where: { id }, data: input });
	const position = await db().budgetLine.count();
	return db().budgetLine.create({ data: { ...input, position } });
}

export const listActuals = () => db().budget.findMany({ where: { actualCents: { not: null } } });

type Field = 'amountCents' | 'actualCents';

export async function setBudget(
	year: number,
	amounts: Map<number, number | null>,
	field: Field = 'amountCents'
) {
	const known = new Map(
		(await db().budget.findMany({ where: { year } })).map((row) => [row.lineId, row[field]])
	);
	await db().$transaction(
		[...amounts].map(([lineId, value]) =>
			db().budget.upsert({
				where: { year_lineId: { year, lineId } },
				create: { year, lineId, [field]: value },
				// Typing another amount over a calculated one ends the calculation
				update: {
					[field]: value,
					...(field === 'amountCents' &&
						known.get(lineId) !== value && { quantityVariableId: null, priceVariableId: null })
				}
			})
		)
	);
}

/** An operation has one line, but the interest of a loan instalment belongs to the financial costs */
async function operations() {
	const [transactions, loanAccounts] = await Promise.all([
		db().bankTransaction.findMany({
			select: { date: true, amountCents: true, budgetLineId: true, label: true, ignored: true }
		}),
		db().account.findMany({ where: { code: { in: [accounts.loan, accounts.loanInterest] } } })
	]);
	const lineOf = (code: string) => loanAccounts.find((a) => a.code === code)?.budgetLineId ?? null;
	const loanLine = lineOf(accounts.loan);
	const interestLine = lineOf(accounts.loanInterest);
	return transactions.flatMap((t) => {
		const split =
			loanLine && interestLine && t.budgetLineId === loanLine
				? loanSplit(t.label, t.amountCents)
				: null;
		if (!split) return [t];
		const interest = Math.sign(t.amountCents) * split.interestCents;
		return [
			{ ...t, amountCents: t.amountCents - interest },
			{ ...t, amountCents: interest, budgetLineId: interestLine }
		];
	});
}

export async function budgetReport(requested?: number, estimate: Estimate = 'smoothed') {
	const [funders, lines, transactions, budgets, bank] = await Promise.all([
		listFunders(),
		listBudgetLines(),
		operations(),
		db().budget.findMany(),
		overview()
	]);
	const asOf = transactions.reduce((max, t) => (t.date > max ? t.date : max), '') || today();
	const year = requested || Number(asOf.slice(0, 4));
	const current = year === Number(asOf.slice(0, 4));
	// A finished year is read whole
	const finished = year < Number(asOf.slice(0, 4));
	const cutoff = finished ? `${year}-12-31` : `${year}${asOf.slice(4)}`;
	const previousCutoff = sameDayLastYear(cutoff);
	const stored = (y: number, lineId: number | null) =>
		budgets.find((b) => b.year === y && b.lineId === lineId);
	const budgetOf = (y: number, lineId: number | null) => stored(y, lineId)?.amountCents ?? null;
	const months = current ? elapsedMonths(asOf) : 12;
	const spread = (cents: number) => Math.round((cents * months) / 12);

	const firstDate = transactions.reduce((min, t) => (t.date < min ? t.date : min), asOf);
	const comparable = comparableYears(year, firstDate, estimate === 'previous' ? 1 : 3);
	const banked = (lineId: number | null) => {
		const own = transactions.filter((t) => t.budgetLineId === lineId);
		const sum = (from: string, to: string) =>
			own.reduce((s, t) => (t.date >= from && t.date <= to ? s + t.amountCents : s), 0);
		return {
			remainderCents: expectedRemainder(own, cutoff, comparable, estimate),
			previousCents: sum(`${year - 1}-01-01`, `${year - 1}-12-31`),
			previousToDateCents: sum(`${year - 1}-01-01`, previousCutoff),
			actualCents: sum(`${year}-01-01`, cutoff),
			budgetCents: budgetOf(year, lineId),
			nextCents: budgetOf(year + 1, lineId)
		};
	};
	const rows = lines.map((line) => {
		if (!isNonCash(line.role)) {
			const amounts = banked(line.id);
			const method = finished ? 'ACTUAL' : line.method;
			return { ...line, ...amounts, forecastCents: forecast(method, amounts) };
		}
		// Yearly figures from the accounts, spread over the months for the comparisons to date
		const before = stored(year - 1, line.id);
		const previousCents = before?.actualCents ?? before?.amountCents ?? 0;
		const own = stored(year, line.id);
		const forecastCents = own?.actualCents ?? own?.amountCents ?? 0;
		return {
			...line,
			previousCents,
			previousToDateCents: spread(previousCents),
			actualCents: spread(forecastCents),
			budgetCents: budgetOf(year, line.id),
			nextCents: budgetOf(year + 1, line.id),
			forecastCents
		};
	});
	const unsorted = banked(null);
	const values = rows.map((row) => ({
		...row,
		previous: row.previousCents,
		previousToDate: row.previousToDateCents,
		budget: row.budgetCents ?? 0,
		toDate: row.actualCents,
		forecast: row.forecastCents,
		next: row.nextCents ?? 0
	}));
	// Operations without a budget line move the treasury but belong to no result yet
	if (unsorted.previousCents || unsorted.actualCents) {
		values.push({
			id: 0,
			name: 'Opérations sans poste',
			section: '',
			position: rows.length,
			role: 'OTHER_CASH',
			method: 'ACTUAL',
			...unsorted,
			forecastCents: unsorted.actualCents,
			previous: unsorted.previousCents,
			previousToDate: unsorted.previousToDateCents,
			budget: 0,
			toDate: unsorted.actualCents,
			forecast: unsorted.actualCents,
			next: 0
		});
	}
	const statement = incomeStatement(values);
	const releaseMissing = rows.some(
		(r) => r.role === 'GRANT_RELEASE' && !r.forecastCents && r.previousCents
	);
	const nextMissing = rows.filter(
		(r) => r.nextCents === null && r.role !== 'OTHER_CASH' && (r.previousCents || r.forecastCents)
	).length;
	// One point per year of history, the year shown being its forecast
	const roleOf = new Map(lines.map((line) => [line.id, line.role]));
	const firstYear = Math.max(Number(firstDate.slice(0, 4)), year - 5);
	const series = Array.from({ length: year - firstYear + 1 }, (_, index) => {
		const y = firstYear + index;
		const roleSums: Partial<Record<Role, number>> = {};
		if (y === year) {
			for (const row of rows) roleSums[row.role] = (roleSums[row.role] ?? 0) + row.forecastCents;
		} else {
			for (const t of transactions) {
				if (!t.date.startsWith(`${y}-`)) continue;
				const role = roleOf.get(t.budgetLineId ?? 0);
				if (role) roleSums[role] = (roleSums[role] ?? 0) + t.amountCents;
			}
		}
		const spent = (from: string, to: string) =>
			transactions.filter(
				(t) => !t.budgetLineId && !t.ignored && t.amountCents < 0 && t.date >= from && t.date <= to
			);
		const unclassified = spent(`${y}-01-01`, y === year ? cutoff : `${y}-12-31`);
		const unclassifiedCents =
			unclassified.reduce((sum, t) => sum + t.amountCents, 0) +
			// Like every other line, the year in progress counts what is still expected
			(y === year && !finished
				? expectedRemainder(spent('0000-01-01', '9999-12-31'), cutoff, comparable, estimate)
				: 0);
		return {
			year: y,
			forecast: y === year && !finished,
			partial: firstDate > `${y}-01-31`,
			revenueCents: roleSums.REVENUE ?? 0,
			staffCents: -(roleSums.STAFF ?? 0),
			roleSums,
			unclassifiedCents
		};
	});
	const treasuryAt = (date: string) =>
		bank.history.find((point) => point.date === date)?.balanceCents ?? null;
	const startCents = treasuryAt(`${year - 1}-12-31`);
	const balance = bank.history.at(-1)?.balanceCents;
	// Only the year in progress has a treasury ahead of it
	const endCents =
		current && balance !== undefined
			? balance + statement.totals.cash.forecast - statement.totals.cash.toDate
			: treasuryAt(`${year}-12-31`);
	const subsidies = subsidiesAmong(transactions, lines).filter((s) => s.date <= cutoff);
	const expected = rows.reduce(
		(s, r) => (r.role === 'SUBSIDY' || r.role === 'INVESTMENT_GRANT' ? s + r.forecastCents : s),
		0
	);
	return {
		funding: funding(
			subsidies,
			funders,
			series.map((point) => point.year),
			finished ? undefined : { year, cents: expected }
		),
		// The colour of a funder follows its place in the list, whatever the amounts shown
		funderIds: funders.map((f) => f.id),
		year,
		estimate,
		ordered: await orderedRevenue(year),
		asOf: cutoff,
		current,
		rows,
		unsorted,
		statement,
		values: values.map(
			({ id, role, previous, previousToDate, budget, toDate, forecast, next }) => ({
				id,
				role: role as Role,
				previous,
				previousToDate,
				budget,
				toDate,
				forecast,
				next
			})
		),
		series,
		releaseMissing,
		nextMissing,
		startCents,
		previousStartCents: treasuryAt(`${year - 2}-12-31`),
		endCents,
		nextEndCents:
			current && endCents !== null && budgets.some((b) => b.year === year + 1)
				? endCents + statement.totals.cash.next
				: null,
		years: [
			...new Set([
				...transactions.map((t) => Number(t.date.slice(0, 4))),
				...budgets.map((b) => b.year),
				year
			])
		].sort((a, b) => b - a)
	};
}

export const listFunders = () =>
	db().funder.findMany({ include: { contact: true }, orderBy: { id: 'asc' } });

function subsidiesAmong(
	transactions: { date: string; label: string; amountCents: number; budgetLineId: number | null }[],
	lines: { id: number; role: Role }[]
): Subsidy[] {
	const roleOf = new Map(lines.map((line) => [line.id, line.role]));
	return transactions.flatMap((t) => {
		const role = roleOf.get(t.budgetLineId ?? 0);
		if (role !== 'SUBSIDY' && role !== 'INVESTMENT_GRANT') return [];
		return [{ ...t, investment: role === 'INVESTMENT_GRANT' }];
	});
}

/** The subsidies no funder is recognised in, most recent first */
export async function unknownSubsidies() {
	const [funders, lines, transactions] = await Promise.all([
		listFunders(),
		listBudgetLines(),
		operations()
	]);
	return subsidiesAmong(transactions, lines)
		.filter((s) => !funderOf(s.label, funders))
		.sort((a, b) => b.date.localeCompare(a.date));
}

export async function saveFunder(
	input: { name: string; patterns: string; contactId?: number | null },
	id?: number
) {
	if (!funderWords(input.patterns).length) {
		throw new BusinessError('Indiquez au moins un mot du libellé bancaire.');
	}
	if (input.patterns.length > 1000) throw new BusinessError('La liste de mots est trop longue.');
	const duplicate = await db().funder.findFirst({
		where: { name: input.name, NOT: id ? { id } : undefined }
	});
	if (duplicate) throw new BusinessError('Un financeur porte déjà ce nom.');
	if (input.contactId && !(await db().contact.findUnique({ where: { id: input.contactId } }))) {
		throw new BusinessError('Ce contact n’existe plus.');
	}
	const data = { ...input, contactId: input.contactId ?? null };
	if (id) await db().funder.update({ where: { id }, data });
	else await db().funder.create({ data });
}

export const deleteFunder = (id: number) => db().funder.delete({ where: { id } });

/** Starts next year's budget from this year's forecast, keeping the amounts already typed */
export async function prefillNextBudget(year: number) {
	const report = await budgetReport(year);
	const missing = report.rows.filter((r) => r.nextCents === null && r.role !== 'OTHER_CASH');
	await setBudget(report.year + 1, new Map(missing.map((r) => [r.id, r.forecastCents])));
	return missing.length;
}

export const listInvestments = async () =>
	(
		await db().investmentItem.findMany({
			include: { assetLines: { select: { amountCents: true } } },
			orderBy: [{ year: 'asc' }, { family: 'asc' }, { id: 'asc' }]
		})
	).map(({ assetLines, ...item }) => ({
		...item,
		// What the inventory says was bought for this line of the plan
		realizedCents: assetLines.reduce((sum, line) => sum + line.amountCents, 0)
	}));

export interface InvestmentInput {
	family: string;
	label: string;
	isAsset: boolean;
	year: number;
	quarter: number | null;
	quantity: number;
	unitPriceCents: number;
	funding: string;
	depreciationYears: number;
	priority: number | null;
	approved: boolean;
}

export async function saveInvestment(input: InvestmentInput, id?: number) {
	if (input.quantity < 1 || input.depreciationYears < 1) {
		throw new BusinessError('La quantité et la durée doivent être positives.');
	}
	if (id) await db().investmentItem.update({ where: { id }, data: input });
	else await db().investmentItem.create({ data: input });
}

export const deleteInvestment = (id: number) => db().investmentItem.delete({ where: { id } });
