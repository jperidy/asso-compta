import { levelOnApp } from '#lib/domain/permissions';
import { addDays, isIsoDate, today as currentDay } from '#lib/domain/dates';
import {
	CellError,
	cellText,
	checkRules,
	needsReminder,
	datesBetween,
	enterCell,
	landing,
	expectedOf,
	patternDays,
	plannedOf,
	publicHolidays,
	rebalance,
	annualMinutes,
	leaveRights,
	leavePeriod,
	leavePeriods,
	sport,
	totals,
	type Day
} from '#lib/domain/worktime';
import { db, type Tx } from '../db';
import { BusinessError } from '../errors';

export interface Reader {
	id: number;
	name: string;
	access: string;
}

export interface Access {
	/** Plans and changes anyone's time */
	director: boolean;
	/** Reads everyone's time: the director and the board */
	board: boolean;
	/** The reader's own record, when they are an employee */
	employeeId: number | null;
}

export async function accessOf(user: Reader): Promise<Access> {
	const level = levelOnApp(user.access, 'equipe');
	const director = level === 'write';
	const own =
		level === 'none' ? null : await db().employee.findUnique({ where: { userId: user.id } });
	return { director, board: director || level === 'read', employeeId: own?.id ?? null };
}

export async function canOpenWorktime(user: Reader) {
	const access = await accessOf(user);
	return access.board || access.employeeId !== null;
}

export const canReadTime = (access: Access, employeeId: number) =>
	access.board || access.employeeId === employeeId;

export const canEnterTime = (access: Access, employeeId: number) =>
	access.director || access.employeeId === employeeId;

export interface EmployeeInput {
	name: string;
	userId: number | null;
	active: boolean;
	/** Left as they are when the form did not ask */
	leaveBalanceHundredths?: number;
	leaveBalanceDate?: string;
}

export interface ContractInput {
	kind: string;
	convention: string;
	startDate: string;
	endDate: string;
	weeklyMinutes: number;
	/** Left empty, the yearly hours follow the weekly ones */
	annualMinutes: number | null;
	modulated: boolean;
	leaveDays: number;
	leaveStartMonth: number;
	workDays: number;
}

async function checkEmployee(input: EmployeeInput, id?: number) {
	if (!input.name.trim()) throw new BusinessError('Indiquez le nom.');
	const { leaveBalanceDate: date, leaveBalanceHundredths: balance = 0 } = input;
	if (date && !isIsoDate(date)) {
		throw new BusinessError('Indiquez une date valide.', 'leaveBalanceDate');
	}
	if (Math.abs(balance) > 100_00) {
		throw new BusinessError('Vérifiez le solde de congés repris.', 'leaveBalance');
	}
	if (input.userId) {
		const taken = await db().employee.findUnique({ where: { userId: input.userId } });
		if (taken && taken.id !== id) {
			throw new BusinessError(`Ce compte est déjà celui de ${taken.name}.`);
		}
	}
}

/** Yearly hours of a part-time are the full-time ones in proportion */
export function contractData(input: ContractInput) {
	if (!isIsoDate(input.startDate)) throw new BusinessError('Date de début invalide.');
	if (input.endDate && input.endDate < input.startDate) {
		throw new BusinessError('La fin du contrat précède son début.');
	}
	if (input.weeklyMinutes <= 0 || input.weeklyMinutes > sport.weekMinutes) {
		throw new BusinessError('La durée par semaine doit être comprise entre 0 et 48 h.');
	}
	const share = Math.min(1, input.weeklyMinutes / sport.fullWeekMinutes);
	const yearly = input.annualMinutes ?? Math.round((sport.annualMinutes * share) / 60) * 60;
	if (!(input.leaveStartMonth in leavePeriods)) {
		throw new BusinessError('Période des congés inconnue.');
	}
	if (input.workDays !== 5 && input.workDays !== 6) {
		throw new BusinessError('Un contrat compte 5 ou 6 jours travaillés par semaine.');
	}
	if (input.leaveDays < 0 || input.leaveDays > 60) {
		throw new BusinessError('Vérifiez le nombre de jours de congés.');
	}
	return { ...input, annualMinutes: yearly };
}

export async function createEmployee(input: EmployeeInput, contract: ContractInput) {
	await checkEmployee(input);
	const data = contractData(contract);
	return db().employee.create({ data: { ...input, contracts: { create: data } } });
}

export async function updateEmployee(id: number, input: EmployeeInput) {
	await checkEmployee(input, id);
	return db().employee.update({ where: { id }, data: input });
}

/** Someone who had left is back in the team, unless the contract entered is already over */
export async function addContract(employeeId: number, input: ContractInput, now = currentDay()) {
	const contract = contractData(input);
	return db().$transaction(async (tx) => {
		await tx.workContract.create({ data: { employeeId, ...contract } });
		if (contract.endDate && contract.endDate < now) return { isBack: false };
		const { count } = await tx.employee.updateMany({
			where: { id: employeeId, active: false },
			data: { active: true }
		});
		return { isBack: count > 0 };
	});
}

export async function updateContract(employeeId: number, id: number, input: ContractInput) {
	const data = contractData(input);
	const { count } = await db().workContract.updateMany({ where: { id, employeeId }, data });
	if (!count) throw new BusinessError('Contrat introuvable.');
}

export const removeContract = (employeeId: number, id: number) =>
	db().workContract.deleteMany({ where: { id, employeeId } });

export const getEmployee = (id: number) =>
	db().employee.findUnique({
		where: { id },
		include: { contracts: { orderBy: { startDate: 'desc' } } }
	});

export const listEmployees = () =>
	db().employee.findMany({ orderBy: [{ active: 'desc' }, { name: 'asc' }] });

export type EnteredDay = Day & { enteredBy: string; enteredAt: Date | null };

/** Every day of the period, blank ones included */
export async function daysOf(employeeId: number, from: string, to: string): Promise<EnteredDay[]> {
	const rows = await db().workDay.findMany({
		where: { employeeId, date: { gte: from, lte: to } }
	});
	const found = new Map(rows.map((row) => [row.date, row]));
	return datesBetween(from, to).map((date) => {
		const row = found.get(date);
		return {
			date,
			plannedMinutes: row?.plannedMinutes ?? 0,
			workedMinutes: row?.workedMinutes ?? null,
			absence: row?.absence ?? '',
			enteredBy: row?.enteredBy ?? '',
			enteredAt: row?.enteredAt ?? null
		};
	});
}

export async function yearOf(employeeId: number, year: number, now = currentDay()) {
	const employee = await getEmployee(employeeId);
	if (!employee) return null;
	const days = await daysOf(employeeId, `${year}-01-01`, `${year}-12-31`);
	const overtime = await db().overtimeDeclaration.findMany({
		where: { employeeId, date: { gte: `${year}-01-01`, lte: `${year}-12-31` } },
		orderBy: { date: 'desc' }
	});
	const owed = annualMinutes(employee.contracts, year);
	// Leave runs on its own period: the one going on, or the one starting that year
	const reference = now.startsWith(`${year}-`) ? now : `${year}-12-31`;
	const current =
		employee.contracts.find((contract) => contract.startDate <= reference) ?? employee.contracts[0];
	const period = leavePeriod(current?.leaveStartMonth ?? 6, reference);
	const rights = leaveRights(employee.contracts, employee, period);
	const leave = await db().workDay.findMany({
		where: {
			employeeId,
			absence: 'LEAVE',
			date: {
				gte: period.from,
				lte: period.to,
				// What was taken until then is already in the balance
				...(rights.carried && { gt: rights.carried.date })
			}
		}
	});
	const overtimeMinutes = overtime.reduce((sum, item) => sum + item.minutes, 0);
	const overall = totals(days);
	const end = landing(days, employee.contracts, owed, overtimeMinutes);
	return {
		employee,
		days,
		overtime,
		annualMinutes: owed,
		leaveDays: rights.days,
		leaveCarried: rights.carried,
		leavePeriod: period,
		...overall,
		/** What the year will weigh: what was done, then what is still planned */
		expectedMinutes: end.minutes,
		/** Above the yearly hours, declared overtime set apart */
		excessMinutes: end.gap,
		overtimeMinutes,
		leaveTaken: leave.filter((day) => day.date <= now).length,
		leavePlanned: leave.filter((day) => day.date > now).length,
		missingDays: days.filter(
			(day) => day.date < now && plannedOf(day) > 0 && day.workedMinutes === null && !day.absence
		).length,
		alerts: checkRules(days, employee.contracts)
	};
}

export async function team(year: number, now = currentDay()) {
	const employees = await db().employee.findMany({
		where: { active: true },
		orderBy: { name: 'asc' }
	});
	const rows = await Promise.all(
		employees.map(async (employee) => (await yearOf(employee.id, year, now))!)
	);
	return rows;
}

export interface DayEntry {
	date: string;
	plannedMinutes?: number;
	workedMinutes: number | null;
	absence: string;
}

const write = (tx: Tx, employeeId: number, date: string, data: Partial<Omit<Day, 'date'>>) =>
	tx.workDay.upsert({
		where: { employeeId_date: { employeeId, date } },
		create: { employeeId, date, ...data },
		update: data
	});

/** Without `planned`, the planned hours are left as they are: only the director changes them */
export async function saveDays(employeeId: number, entries: DayEntry[], { planned = false } = {}) {
	for (const entry of entries) {
		if (!isIsoDate(entry.date)) throw new BusinessError('Date invalide.');
	}
	await db().$transaction(async (tx) => {
		for (const { date, plannedMinutes, workedMinutes, absence } of entries) {
			await write(tx, employeeId, date, {
				workedMinutes,
				absence,
				...(planned && plannedMinutes !== undefined && { plannedMinutes })
			});
		}
	});
}

export interface CellEntry {
	employeeId: number;
	date: string;
	/** Hours, or C, M, F or A; see `enterCell` */
	value: string;
}

/**
 * The cells changed on the calendar. Whoever records hours or an absence is kept with the day; a change
 * of plan is not an entry and leaves that trace alone.
 */
export async function enterDays(
	cells: CellEntry[],
	author: { name: string; director: boolean },
	today = currentDay()
) {
	if (cells.some((cell) => !isIsoDate(cell.date))) throw new BusinessError('Date invalide.');
	return db().$transaction(
		async (tx) => {
			let changed = 0;
			for (const { employeeId, date, value } of cells) {
				const row = await tx.workDay.findUnique({
					where: { employeeId_date: { employeeId, date } }
				});
				const day = {
					date,
					plannedMinutes: row?.plannedMinutes ?? 0,
					workedMinutes: row?.workedMinutes ?? null,
					absence: row?.absence ?? ''
				};
				let next: Day;
				try {
					next = enterCell(day, value, { today, director: author.director });
				} catch (error) {
					if (error instanceof CellError) throw new BusinessError(error.message);
					throw error;
				}
				if (cellText(next, today) === cellText(day, today)) continue;
				const { plannedMinutes, workedMinutes, absence } = next;
				const entered = workedMinutes !== day.workedMinutes || absence !== day.absence;
				const data = {
					plannedMinutes,
					workedMinutes,
					absence,
					...(entered && { enteredBy: author.name, enteredAt: new Date() })
				};
				await tx.workDay.upsert({
					where: { employeeId_date: { employeeId, date } },
					create: { employeeId, date, ...data },
					update: data
				});
				changed++;
			}
			return changed;
		},
		{ timeout: 120000 }
	);
}

export async function applyPattern(input: {
	employeeIds: number[];
	from: string;
	to: string;
	week: number[];
	skipHolidays: boolean;
}) {
	const { employeeIds, from, to, week, skipHolidays } = input;
	if (!employeeIds.length) throw new BusinessError('Choisissez au moins une personne.');
	if (!isIsoDate(from) || !isIsoDate(to) || to < from) {
		throw new BusinessError('Vérifiez les dates de la période.');
	}
	if (to > addDays(from, 366)) throw new BusinessError('Planifiez une année au plus à la fois.');
	const holidays = new Map(
		[...new Set([from, to].map((date) => Number(date.slice(0, 4))))].flatMap((year) => [
			...publicHolidays(year)
		])
	);
	const days = patternDays(from, to, week, (date) => skipHolidays && holidays.has(date));
	await db().$transaction(
		async (tx) => {
			for (const employeeId of employeeIds) {
				const contracts = await tx.workContract.findMany({ where: { employeeId } });
				for (const day of days) {
					const under = contracts.some(
						(c) => c.startDate <= day.date && (!c.endDate || day.date <= c.endDate)
					);
					await write(tx, employeeId, day.date, {
						plannedMinutes: under ? day.plannedMinutes : 0
					});
				}
			}
		},
		{ timeout: 120000 }
	);
	return days.length;
}

/**
 * The planned days to come, rescaled so that the year ends on the hours owed plus the overtime already
 * declared. Days already past or entered are left alone.
 */
export async function proposeAdjustment(employeeId: number, year: number, now = currentDay()) {
	const report = await yearOf(employeeId, year, now);
	if (!report) return null;
	const open = report.days.filter(
		(day) => day.date > now && !day.absence && day.workedMinutes === null && day.plannedMinutes > 0
	);
	const fixed = report.days
		.filter((day) => !open.includes(day))
		.reduce((sum, day) => sum + expectedOf(day), 0);
	const target = report.annualMinutes + report.overtimeMinutes - fixed;
	const current = open.reduce((sum, day) => sum + day.plannedMinutes, 0);
	const proposed = rebalance(open, target);
	const months = new Map<string, { before: number; after: number }>();
	for (const [index, day] of open.entries()) {
		const month = day.date.slice(0, 7);
		const found = months.get(month) ?? { before: 0, after: 0 };
		found.before += day.plannedMinutes;
		found.after += proposed[index]!.plannedMinutes;
		months.set(month, found);
	}
	return {
		employee: report.employee,
		annualMinutes: report.annualMinutes,
		overtimeMinutes: report.overtimeMinutes,
		fixedMinutes: fixed,
		targetMinutes: target,
		currentMinutes: current,
		proposedMinutes: proposed.reduce((sum, day) => sum + day.plannedMinutes, 0),
		months: [...months].map(([month, values]) => ({ month, ...values })),
		days: proposed
	};
}

export async function applyAdjustment(employeeId: number, year: number, now = currentDay()) {
	const proposal = await proposeAdjustment(employeeId, year, now);
	if (!proposal?.days.length) {
		throw new BusinessError('Il ne reste aucune journée prévue à ajuster.');
	}
	await db().$transaction(
		async (tx) => {
			for (const { date, plannedMinutes } of proposal.days) {
				await write(tx, employeeId, date, { plannedMinutes });
			}
		},
		{ timeout: 120000 }
	);
}

export async function declareOvertime(
	input: {
		employeeId: number;
		date: string;
		minutes: number;
		compensation: string;
		reason: string;
	},
	declaredBy: string
) {
	if (!isIsoDate(input.date)) throw new BusinessError('Date invalide.');
	if (input.minutes <= 0) throw new BusinessError('Indiquez le nombre d’heures.');
	return db().overtimeDeclaration.create({ data: { ...input, declaredBy } });
}

export const removeOvertime = (employeeId: number, id: number) =>
	db().overtimeDeclaration.deleteMany({ where: { id, employeeId } });

export async function accounts() {
	const users = await db().user.findMany({
		where: { active: true },
		orderBy: { name: 'asc' },
		include: { employee: true }
	});
	return users.map(({ id, name, email, employee }) => ({
		id,
		name,
		email,
		employeeName: employee?.name ?? ''
	}));
}

export const setReminder = (employeeId: number, reminder: boolean) =>
	db().employee.update({ where: { id: employeeId }, data: { reminder } });

/** The people who should be reminded to enter the hours of a day, with the address to reach them */
export async function employeesToRemind(date: string) {
	const employees = await db().employee.findMany({
		where: { active: true, reminder: true, userId: { not: null } },
		include: { user: true }
	});
	const due = [];
	for (const employee of employees) {
		const [day] = await daysOf(employee.id, date, date);
		if (day && needsReminder(day, employee.reminder)) {
			due.push({ employeeId: employee.id, name: employee.name, email: employee.user?.email ?? '' });
		}
	}
	return due;
}
