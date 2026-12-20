import { comparableYears } from '#lib/domain/budget';
import { today } from '#lib/domain/dates';
import {
	byPrefix,
	correctedRemaining,
	explainRemainder,
	isProductRole,
	landingRoles,
	roleOfAccount,
	type Explanation,
	type Flow,
	type LandingRole
} from '#lib/domain/landing';
import { isNonCash, roles, type Role } from '#lib/domain/statement';
import type { YearRoles } from '#lib/domain/charts';
import { db } from '../db';
import { BusinessError } from '../errors';
import { listBudgetLines } from './budget';

export interface LandingRow {
	key: string;
	name: string;
	role: LandingRole;
	previousCents: number;
	budgetCents: number | null;
	actualCents: number;
	remainingCents: number;
	/** The remainder the application proposes, whether or not it was corrected */
	proposedCents: number;
	corrected: boolean;
	/** What the owner wrote when correcting the proposal */
	note: string;
	explanation: Explanation<Booked>;
	forecastCents: number;
}

export interface Booked {
	date: string;
	accountCode: string;
	label: string;
	amountCents: number;
}

const isLandingRole = (role: Role): role is LandingRole =>
	(landingRoles as readonly Role[]).includes(role);

const sum = (flows: Flow[]) => flows.reduce((total, flow) => total + flow.amountCents, 0);

/**
 * Where the accounting year stands and where it should end: the books for what is done, past
 * years for what is still to come. Amounts are signed, expenses negative.
 */
export async function landingReport(requested?: number) {
	const [
		lines,
		budgets,
		activityBudgets,
		activities,
		accounts,
		journal,
		past,
		lastOperation,
		adjustments
	] = await Promise.all([
		listBudgetLines(),
		db().budget.findMany(),
		db().activityBudget.findMany(),
		db().activityAccount.findMany(),
		db().account.findMany({ select: { code: true, label: true, budgetLineId: true } }),
		db().journalLine.findMany({
			where: {
				OR: [{ accountCode: { startsWith: '6' } }, { accountCode: { startsWith: '7' } }]
			},
			select: {
				accountCode: true,
				debitCents: true,
				creditCents: true,
				entry: { select: { date: true, label: true } }
			}
		}),
		db().pastAmount.findMany(),
		db().bankTransaction.aggregate({ _max: { date: true } }),
		db().landingAdjustment.findMany()
	]);
	const booked: Booked[] = journal.map((line) => ({
		date: line.entry.date,
		accountCode: line.accountCode,
		label: line.entry.label,
		amountCents: line.creditCents - line.debitCents
	}));
	const now = today();
	const asOf =
		[lastOperation._max.date ?? '', ...booked.map((b) => b.date).filter((date) => date <= now)]
			.sort()
			.at(-1) || now;
	const currentYear = Number(asOf.slice(0, 4));
	const year = requested || currentYear;
	const finished = year < currentYear;
	const cutoff = finished ? `${year}-12-31` : `${year}${asOf.slice(4)}`;

	const ofYear = (list: { date: string }[], y: number) =>
		list.some((item) => item.date.startsWith(`${y}-`));
	// A past year taken over from the accountant replaces what little the application holds of it
	const takenOver = new Set(past.map((row) => row.year));
	const books = (y: number): Booked[] =>
		takenOver.has(y)
			? past.filter((row) => row.year === y)
			: booked.filter((row) => row.date.startsWith(`${y}-`));
	const known = (y: number) => takenOver.has(y) || ofYear(booked, y);
	const dated = (y: number) =>
		takenOver.has(y)
			? past.some((row) => row.year === y && row.dated)
			: // Books started during the year would forget its beginning
				booked.some((row) => row.date >= `${y}-01-01` && row.date <= `${y}-02-29`);
	const replayed = comparableYears(
		year,
		`${[year - 3, year - 2, year - 1].find(dated) ?? year}-01-01`,
		3
	).filter(dated);

	const lineByAccount = new Map(
		accounts.flatMap((account) =>
			account.budgetLineId ? [[account.code, account.budgetLineId] as const] : []
		)
	);
	const chart = new Map(accounts.map((account) => [account.code, account.label]));
	const pastLabels = new Map(past.map((row) => [row.accountCode, row.label]));
	const activityByAccount = new Map(activities.map((row) => [row.accountCode, row.activity]));
	const lineById = new Map(lines.map((line) => [line.id, line]));
	const onlyLineOf = (role: Role) => {
		const own = lines.filter((line) => line.role === role);
		return own.length === 1 ? own[0]! : undefined;
	};

	const names = new Map<string, { name: string; role: LandingRole; order: number }>();
	const register = (key: string, name: string, role: LandingRole, order: number) => {
		if (!names.has(key)) names.set(key, { name, role, order });
		return key;
	};
	const lineKey = (line: (typeof lines)[number]) =>
		register(`line:${line.id}`, line.name, line.role as LandingRole, line.position);
	/** Sales go by activity, everything else by budget line */
	const keyOf = (accountCode: string) => {
		const byClass = roleOfAccount(accountCode);
		if (byClass === 'REVENUE') {
			const activity = byPrefix(activityByAccount, accountCode);
			const name =
				activity ??
				(chart.get(accountCode) ||
					pastLabels.get(accountCode) ||
					byPrefix(chart, accountCode) ||
					accountCode);
			return register(`activity:${name}`, name, 'REVENUE', 0);
		}
		const mapped = lineById.get(byPrefix(lineByAccount, accountCode) ?? 0);
		const line = mapped && isLandingRole(mapped.role) ? mapped : onlyLineOf(byClass);
		return line
			? lineKey(line)
			: register(`role:${byClass}`, `${roles[byClass]}, sans poste`, byClass, 1_000_000);
	};

	const grouped = (list: Booked[]) => {
		const map = new Map<string, Booked[]>();
		for (const row of list) {
			const key = keyOf(row.accountCode);
			if (!map.has(key)) map.set(key, []);
			map.get(key)!.push(row);
		}
		return map;
	};
	const own = grouped(books(year));
	const previous = grouped(books(year - 1));
	const replay = grouped(replayed.flatMap(books));

	// Budgets are typed by line, except for sales which are typed by activity
	for (const line of lines) {
		if (line.role === 'REVENUE' || !isLandingRole(line.role)) continue;
		if (budgets.some((b) => b.lineId === line.id && (b.year === year || b.year === year - 1))) {
			lineKey(line);
		}
	}
	for (const budget of activityBudgets) {
		if (budget.year === year) {
			register(`activity:${budget.activity}`, budget.activity, 'REVENUE', 0);
		}
	}

	const rows: LandingRow[] = [...names]
		.sort(([, a], [, b]) => a.order - b.order || a.name.localeCompare(b.name, 'fr'))
		.map(([key, { name, role }]) => {
			const lineId = key.startsWith('line:') ? Number(key.slice(5)) : null;
			const stored = (y: number) => budgets.find((b) => b.year === y && b.lineId === lineId);
			const budgetCents =
				role === 'REVENUE'
					? (activityBudgets.find((b) => b.year === year && b.activity === name)?.amountCents ??
						null)
					: (stored(year)?.amountCents ?? null);
			const flows = own.get(key) ?? [];
			const actualCents = sum(flows.filter((flow) => flow.date <= cutoff));
			const aheadCents = sum(flows.filter((flow) => flow.date > cutoff));
			// Depreciation and released grants are booked once a year: their typed figure counts
			const typed = isNonCash(role)
				? // A zero left in the budget says nothing: the past knows better
					stored(year)?.actualCents || stored(year)?.amountCents || null
				: null;
			const before = stored(year - 1);
			const previousCents =
				isNonCash(role) && !known(year - 1)
					? (before?.actualCents ?? before?.amountCents ?? 0)
					: sum(previous.get(key) ?? []);
			const pending = { actualCents, aheadCents, budgetCents, typedCents: typed };
			const explanation = explainRemainder(
				pending,
				{ flows: replay.get(key) ?? [], years: replayed },
				cutoff,
				flows.filter((flow) => flow.date > cutoff)
			);
			const proposed = finished ? aheadCents : explanation.proposedCents;
			const correction = finished
				? undefined
				: adjustments.find((a) => a.year === year && a.key === key);
			const remaining = correction ? correctedRemaining(correction, actualCents) : proposed;
			return {
				key,
				name,
				role,
				previousCents,
				budgetCents,
				actualCents,
				remainingCents: remaining,
				proposedCents: proposed,
				corrected: Boolean(correction),
				note: correction?.note ?? '',
				explanation,
				forecastCents: actualCents + remaining
			};
		})
		.filter(
			(r) => r.previousCents || r.budgetCents || r.actualCents || r.forecastCents || r.corrected
		);

	const typedRevenue = activityBudgets.filter((b) => b.year === year);
	const revenueLines = budgets.filter(
		(b) => b.year === year && lineById.get(b.lineId)?.role === 'REVENUE' && b.amountCents !== null
	);
	const revenueBudget = typedRevenue.length
		? typedRevenue.reduce((s, b) => s + b.amountCents, 0)
		: revenueLines.length
			? revenueLines.reduce((s, b) => s + b.amountCents!, 0)
			: null;
	const budgetOf = (role?: LandingRole) =>
		(role === undefined || role === 'REVENUE' ? (revenueBudget ?? 0) : 0) +
		rows.reduce(
			(s, r) =>
				r.role !== 'REVENUE' && (role === undefined || r.role === role)
					? s + (r.budgetCents ?? 0)
					: s,
			0
		);
	const total = (column: 'previousCents' | 'actualCents' | 'forecastCents', products?: boolean) =>
		rows.reduce(
			(s, r) => (products === undefined || isProductRole(r.role) === products ? s + r[column] : s),
			0
		);
	const hasBudget = revenueBudget !== null || rows.some((r) => r.budgetCents !== null);

	const roleSums = (column: 'forecastCents') =>
		rows.reduce<Partial<Record<Role, number>>>((sums, r) => {
			sums[r.role] = (sums[r.role] ?? 0) + r[column];
			return sums;
		}, {});
	const point = (y: number, sums: Partial<Record<Role, number>>, label?: string): YearRoles => ({
		year: y,
		label,
		forecast: false,
		partial: false,
		roleSums: sums,
		unclassifiedCents: 0
	});
	const series: YearRoles[] = [year - 5, year - 4, year - 3, year - 2, year - 1]
		.filter(known)
		.map((y) =>
			point(
				y,
				books(y).reduce<Partial<Record<Role, number>>>((sums, row) => {
					const role = roleOfAccount(row.accountCode);
					sums[role] = (sums[role] ?? 0) + row.amountCents;
					return sums;
				}, {})
			)
		);
	if (hasBudget) {
		const planned = Object.fromEntries(landingRoles.map((role) => [role, budgetOf(role)]));
		series.push(point(year, planned, `Budget ${year}`));
	}
	series.push({
		...point(year, roleSums('forecastCents'), finished ? undefined : `Atterrissage ${year}`),
		forecast: !finished
	});

	const years = [
		...new Set([
			...booked.map((row) => Number(row.date.slice(0, 4))),
			...takenOver,
			...budgets.map((b) => b.year),
			year
		])
	].sort((a, b) => b - a);

	return {
		year,
		years,
		asOf: cutoff,
		current: !finished,
		rows,
		revenueBudget,
		revenueByActivity: typedRevenue.length > 0,
		budgetCents: hasBudget ? budgetOf() : null,
		previousCents: known(year - 1) ? total('previousCents') : null,
		actualCents: total('actualCents'),
		forecastCents: total('forecastCents'),
		replayed: finished ? [] : replayed,
		series
	};
}

/** Replaces the proposed remainder of a line of the year in progress; null goes back to it */
export async function saveRemaining(year: number, key: string, cents: number | null, note = '') {
	const report = await landingReport(year);
	const row = report.rows.find((r) => r.key === key);
	if (!report.current || !row) {
		throw new BusinessError('Seul le reste prévu de l’année en cours se corrige.');
	}
	if (cents === null) {
		await db().landingAdjustment.deleteMany({ where: { year, key } });
		return;
	}
	const data = { remainingCents: cents, actualCents: row.actualCents, note: note.trim() };
	await db().landingAdjustment.upsert({
		where: { year_key: { year, key } },
		create: { year, key, ...data },
		update: data
	});
}
