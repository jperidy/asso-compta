import { addDays, today as currentDay } from '#lib/domain/dates';
import { capitalize, monthName } from '#lib/domain/day-names';
import {
	contractOfMonth,
	isMonth,
	monthPeriod,
	noExtras,
	payrollChanges,
	payrollGaps,
	payrollLines,
	correctionLabel,
	estimateLabel,
	monthsBetween,
	paidDays,
	type PayrollExtras,
	type PayrollLine
} from '#lib/domain/payroll';
import { annualMinutes, formatDays, landing, leavePeriod, leaveRights } from '#lib/domain/worktime';
import { db } from '../db';
import { BusinessError } from '../errors';
import { daysOf, getEmployee, listEmployees } from './worktime';

/** « Décembre 2026 » */
export const monthTitle = (month: string) => capitalize(monthName(`${month}-01`));

const key = (employeeId: number, month: string) => ({
	employeeId_month: { employeeId, month }
});

/** How far back a change is still told: the calendar can be corrected long after the pay */
const monthsBack = 12;

/** Everything the sheets of someone need until a month, read once */
async function readHistory(employeeId: number, month: string) {
	const employee = await getEmployee(employeeId);
	if (!employee) throw new BusinessError('Personne introuvable.');
	const { to } = monthPeriod(month);
	// Leave runs on twelve months of its own, before the oldest sheet looked at
	const first = addDays(monthPeriod(month).from, -31 * 2 * monthsBack);
	const [days, overtime, sheets] = await Promise.all([
		daysOf(employeeId, first, to),
		db().overtimeDeclaration.findMany({ where: { employeeId, date: { gte: first, lte: to } } }),
		db().payrollSheet.findMany({
			where: { employeeId, month: { gte: first.slice(0, 7), lte: month } },
			orderBy: { month: 'asc' }
		})
	]);
	return { employee, days, overtime, sheets };
}

type History = Awaited<ReturnType<typeof readHistory>>;

function leaveLeft({ employee, days }: History, on: string) {
	const { contracts } = employee;
	const current = contracts.find((contract) => contract.startDate <= on);
	const period = leavePeriod(current?.leaveStartMonth ?? 6, on);
	// A balance dated later already counts what is taken until then
	if (employee.leaveBalanceDate > on && employee.leaveBalanceDate <= period.to) return null;
	const rights = leaveRights(contracts, employee, period);
	const since = rights.carried?.date ?? '';
	const taken = days.filter(
		(day) =>
			day.absence === 'LEAVE' && day.date >= period.from && day.date <= on && day.date > since
	);
	return rights.days - taken.length;
}

function yearHours({ employee, days, overtime }: History, year: number) {
	const within = (item: { date: string }) => item.date.startsWith(`${year}-`);
	const owed = annualMinutes(employee.contracts, year);
	const declared = overtime.filter(within).reduce((sum, item) => sum + item.minutes, 0);
	const paid = paidDays(days, employee.contracts).filter(within);
	return { minutes: landing(paid, employee.contracts, owed, declared).minutes, owed };
}

function linesOf(history: History, month: string) {
	const { from, to } = monthPeriod(month);
	return payrollLines({
		month,
		days: history.days.filter((day) => day.date >= from && day.date <= to),
		contracts: history.employee.contracts,
		overtime: history.overtime,
		extras: history.sheets.find((sheet) => sheet.month === month) ?? noExtras,
		leaveLeft: leaveLeft(history, to),
		year: yearHours(history, Number(month.slice(0, 4)))
	});
}

const closedLines = (sheet: History['sheets'][number]) =>
	JSON.parse(sheet.closedLines) as PayrollLine[];

const noLonger = 'Ne plus tenir compte de : ';

/** What changed in the months already closed, unless a closed sheet told it since */
function corrections(history: History, month: string) {
	const closed = history.sheets.filter(
		(sheet) =>
			sheet.closedOn && sheet.month < month && monthsBetween(sheet.month, month) <= monthsBack
	);
	const told = closed.flatMap((sheet) =>
		closedLines(sheet)
			.filter((line) => line.label === correctionLabel)
			.map((line) => line.value)
	);
	const prefix = (sheet: { month: string }) => `${monthTitle(sheet.month)}, `;
	const current = closed.flatMap((sheet) =>
		payrollChanges(closedLines(sheet), linesOf(history, sheet.month)).map(
			(change) => prefix(sheet) + change
		)
	);
	// Only of the months compared here: an older one can no longer be checked
	const undone = told.filter(
		(text) => !current.includes(text) && closed.some((sheet) => text.startsWith(prefix(sheet)))
	);
	const balance = (text: string) =>
		told.filter((one) => one === text).length -
		told.filter((one) => one === noLonger + text).length;
	return [
		...current.filter((text) => balance(text) <= 0),
		...new Set(undone.filter((text) => balance(text) > 0).map((text) => noLonger + text))
	];
}

/** The sheet as it would be written now, whether or not it is closed */
export async function payrollSheet(employeeId: number, month: string, today = currentDay()) {
	if (!isMonth(month)) throw new BusinessError('Mois inconnu.');
	const { from, to } = monthPeriod(month);
	const history = await readHistory(employeeId, month);
	const { employee } = history;
	const saved = history.sheets.find((sheet) => sheet.month === month);
	const own = linesOf(history, month);
	const late = corrections(history, month);
	const days = history.days.filter((day) => day.date >= from && day.date <= to);
	const gaps = payrollGaps(paidDays(days, employee.contracts), today);
	const guessed = gaps.missing + gaps.planned;
	const current = [
		...own,
		...late.map((value) => ({ label: correctionLabel, value })),
		...(guessed
			? [
					{
						label: estimateLabel,
						value: `${formatDays(guessed)}, comptées comme prévu au planning ; un écart sera signalé le mois suivant`
					}
				]
			: [])
	];
	const closed = saved?.closedOn ? closedLines(saved) : null;
	return {
		employee: { id: employee.id, name: employee.name },
		month,
		title: monthTitle(month),
		/** Also after the last contract, when its pay has to be corrected */
		isDue:
			contractOfMonth(employee.contracts, month) !== undefined ||
			closed !== null ||
			late.length > 0,
		extras: (saved ?? noExtras) as PayrollExtras,
		/** As closed, or as it would be closed now */
		lines: closed ?? current,
		closedOn: saved?.closedOn ?? '',
		closedBy: saved?.closedBy ?? '',
		changes: closed ? payrollChanges(closed, own) : [],
		...gaps
	};
}

/** Everyone to pay, or whose pay is to be corrected, in the month */
export async function payrollMonth(month: string, today = currentDay()) {
	if (!isMonth(month)) throw new BusinessError('Mois inconnu.');
	const sheets = await Promise.all(
		(await listEmployees()).map(({ id }) => payrollSheet(id, month, today))
	);
	return sheets.filter((sheet) => sheet.isDue);
}

const openOnly = 'Cette fiche est validée : reprenez-la pour la modifier.';

export async function saveExtras(employeeId: number, month: string, extras: PayrollExtras) {
	if (!isMonth(month)) throw new BusinessError('Mois inconnu.');
	const { bonusCents, advanceCents, expensesCents, transportCents } = extras;
	if ([bonusCents, advanceCents, expensesCents, transportCents].some((cents) => cents < 0)) {
		throw new BusinessError('Les montants ne peuvent pas être négatifs.');
	}
	await db().$transaction(async (tx) => {
		const found = await tx.payrollSheet.findUnique({ where: key(employeeId, month) });
		if (found?.closedOn) throw new BusinessError(openOnly);
		await tx.payrollSheet.upsert({
			where: key(employeeId, month),
			create: { employeeId, month, ...extras },
			update: extras
		});
	});
}

/**
 * Closed before it is handed over, never after: the file given to the accountant and the lines later
 * changes are compared with are then the same.
 */
export async function closeSheet(
	employeeId: number,
	month: string,
	closedBy: string,
	today = currentDay()
) {
	const sheet = await payrollSheet(employeeId, month, today);
	if (!sheet.isDue) throw new BusinessError('Rien à payer ce mois-là.');
	if (sheet.closedOn) return;
	const closed = { closedOn: today, closedBy, closedLines: JSON.stringify(sheet.lines) };
	await db().payrollSheet.upsert({
		where: key(employeeId, month),
		create: { employeeId, month, ...closed },
		update: closed
	});
}

/** Closed too early, or to be handed over again in full */
export const reopenSheet = (employeeId: number, month: string) =>
	db().payrollSheet.updateMany({
		where: { employeeId, month },
		data: { closedOn: '', closedBy: '', closedLines: '' }
	});
