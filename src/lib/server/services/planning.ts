import { byDue, formatEffort, isOpen, minutesLeft } from '#lib/domain/actions';
import { addDays, isIsoDate, today as currentDay } from '#lib/domain/dates';
import { longDay } from '#lib/domain/day-names';
import { canSee } from '#lib/domain/permissions';
import { isEnabled } from '#lib/domain/modules';
import { freeOf, minutesToPlace, type PlanDay } from '#lib/domain/planning';
import { datesBetween, isLeave } from '#lib/domain/worktime';
import { db, type Tx } from '../db';
import { BusinessError } from '../errors';
import { disabledModules } from '../organization';
import { followAction } from './action-maintenance';
import { editable, give, note } from './actions';
import type { Member, Reader } from './team';
import { actionOf, loadBoard, type Board, type BoardAction } from './team-board';

export interface MemberDay extends PlanDay {
	date: string;
	absent: boolean;
	/** Hours were planned that day, even if the person is away since */
	hasPlan: boolean;
	blocks: { id: number; label: string; minutes: number }[];
}

/** Whoever the reader may plan for: the direction plans for everyone, the others for themselves */
export const mayPlan = ({ viewer }: Board, memberId: number) =>
	viewer.contributes && (viewer.director || viewer.memberId === memberId);

/** The days of some people, as an actions planner needs them; nobody has a limit without the working time */
export async function daysOfMembers(board: Board, members: Member[], from: string, to: string) {
	const worktime = isEnabled('/temps', await disabledModules());
	const between = { gte: from, lte: to };
	const employeeIds = worktime ? members.flatMap((member) => member.employeeId ?? []) : [];
	const [planned, reserved] = await Promise.all([
		db().workDay.findMany({ where: { employeeId: { in: employeeIds }, date: between } }),
		db().reservedTime.findMany({
			where: { memberId: { in: members.map((member) => member.id) }, date: between },
			orderBy: { id: 'asc' }
		})
	]);
	const placed = new Map<string, number>();
	for (const { responsibleId, status, slots } of board.actions.values()) {
		if (!responsibleId || status === 'CANCELLED') continue;
		for (const { date, minutes } of slots) {
			const key = `${responsibleId}|${date}`;
			placed.set(key, (placed.get(key) ?? 0) + minutes);
		}
	}
	const dates = datesBetween(from, to);
	return new Map(
		members.map((member) => [
			member.id,
			dates.map((date): MemberDay => {
				const day = planned.find(
					(one) => one.employeeId === member.employeeId && one.date === date
				);
				const blocks = reserved.filter((one) => one.memberId === member.id && one.date === date);
				const limited = worktime && member.employeeId !== null;
				return {
					date,
					hasPlan: Boolean(limited && day?.plannedMinutes),
					// A day off is a rest day, not an absence
					absent: Boolean(limited && day && isLeave(day.absence)),
					planned: limited ? (day && !day.absence ? day.plannedMinutes : 0) : null,
					reserved: blocks.reduce((sum, block) => sum + block.minutes, 0),
					placed: placed.get(`${member.id}|${date}`) ?? 0,
					blocks: blocks.map(({ id, label, minutes }) => ({ id, label, minutes }))
				};
			})
		])
	);
}

async function dayOf(board: Board, memberId: number, date: string) {
	const member = board.members.get(memberId);
	if (!member || !mayPlan(board, memberId)) {
		throw new BusinessError('Vous ne pouvez pas placer du travail pour cette personne.');
	}
	if (!isIsoDate(date) || date < board.today) {
		throw new BusinessError('Choisissez aujourd’hui ou un jour à venir.');
	}
	const day = (await daysOfMembers(board, [member], date, date)).get(memberId)![0]!;
	if (day.planned === 0) {
		throw new BusinessError(
			`${member.name} ${day.absent ? 'est absent·e' : 'n’a pas d’heures prévues'} le ${longDay(date)}.`
		);
	}
	return { member, day };
}

/** Nobody finished it or gave it to someone else since it was read. Holds the row until the end */
async function hold(tx: Tx, action: BoardAction, responsibleId: number) {
	const { count } = await tx.teamAction.updateMany({
		where: { id: action.id, responsibleId, status: action.status },
		data: { estimatedMinutes: { increment: 0 } }
	});
	if (!count) throw new BusinessError('Cette action vient de changer : rechargez la page.');
	return tx.teamActionSlot.findMany({ where: { actionId: action.id } });
}

/**
 * Without a due date chosen by someone, the last day placed is the due date, within those of its main
 * action and of its sub-actions. Returns the due date
 */
async function followPlaced(tx: Tx, action: BoardAction, viewerId: number | null) {
	if (action.dueDate && !action.dueFollows) return action.dueDate;
	const [last, parent, children] = await Promise.all([
		tx.teamActionSlot.findFirst({ where: { actionId: action.id }, orderBy: { date: 'desc' } }),
		tx.teamAction.findFirst({ where: { id: action.parentId ?? 0 } }),
		tx.teamAction.findMany({ where: { parentId: action.id, status: { not: 'CANCELLED' } } })
	]);
	let dueDate = last?.date ?? '';
	// A maintenance always has a date
	if (!dueDate && action.equipmentIds.length) return action.dueDate;
	for (const child of children) if (dueDate && child.dueDate > dueDate) dueDate = child.dueDate;
	if (parent?.dueDate && dueDate > parent.dueDate) dueDate = parent.dueDate;
	await tx.teamAction.update({
		where: { id: action.id },
		data: {
			dueDate,
			dueFollows: dueDate !== '',
			repeatDay: 0,
			...(action.responsibleId &&
				action.responsibleId !== viewerId &&
				dueDate !== action.dueDate && { movedOn: currentDay() })
		}
	});
	await followAction(tx, { ...action, dueDate });
	return dueDate;
}

const addSlot = (tx: Tx, actionId: number, date: string, minutes: number) =>
	tx.teamActionSlot.upsert({
		where: { actionId_date: { actionId, date } },
		update: { minutes: { increment: minutes } },
		create: { actionId, date, minutes }
	});

/** What to know once the work is there: too late, or too much for the day */
const warnings = (dueDate: string, date: string, day: PlanDay, minutes: number) => {
	const free = freeOf(day);
	return [
		dueDate && date > dueDate && 'après l’échéance',
		free !== null && minutes > free && 'au-delà du temps prévu ce jour-là'
	].filter(Boolean);
};

/** Puts the work left on a day of someone, who becomes responsible for it when nobody is */
export async function placeAction(
	user: Reader,
	id: number,
	memberId: number,
	date: string,
	today = currentDay()
) {
	const board = await loadBoard(user, today);
	const action = actionOf(board, id);
	if (action.responsibleId && action.responsibleId !== memberId) {
		throw new BusinessError('Cette action a un autre responsable : changez-le d’abord.');
	}
	if (action.responsibleId) editable(board, id);
	if (!isOpen(action)) throw new BusinessError('Cette action est déjà terminée.');
	const { member, day } = await dayOf(board, memberId, date);
	const given = !action.responsibleId;
	const undated = !action.dueDate;
	const { rest, minutes, dueDate } = await db().$transaction(async (tx) => {
		if (given) {
			if (!member.available) throw new BusinessError('Choisissez une personne de la liste.');
			await give(tx, board, action, memberId);
		}
		const rest = minutesLeft({ ...action, slots: await hold(tx, action, memberId) });
		if (!rest) throw new BusinessError('Tout le temps prévu pour cette action est déjà placé.');
		const minutes = minutesToPlace(rest, day);
		await addSlot(tx, id, date, minutes);
		const dueDate = await followPlaced(tx, action, board.viewer.memberId);
		if (undated) await note(tx, id, `Échéance fixée au ${longDay(dueDate)}`);
		return { rest, minutes, dueDate };
	});
	return [
		given && `confiée à ${member.name}`,
		`${formatEffort(minutes)} placées le ${longDay(date)}`,
		undated && dueDate === date && 'qui devient l’échéance',
		...warnings(dueDate, date, day, minutes),
		rest > minutes && `reste ${formatEffort(rest - minutes)}`
	]
		.filter(Boolean)
		.join(', ');
}

function slotOf(board: Board, id: number, date: string) {
	const action = editable(board, id);
	if (!action.slots.some((one) => one.date === date) || !isOpen(action) || date < board.today) {
		throw new BusinessError('Ce travail n’est plus à cette date.');
	}
	return { action };
}

export async function moveSlot(
	user: Reader,
	id: number,
	from: string,
	to: string,
	today = currentDay()
) {
	const board = await loadBoard(user, today);
	const { action } = slotOf(board, id, from);
	const { day } = await dayOf(board, action.responsibleId!, to);
	if (from === to) return 'rien n’a changé';
	const { minutes, dueDate } = await db().$transaction(async (tx) => {
		const slots = await hold(tx, action, action.responsibleId!);
		const slot = slots.find((one) => one.date === from);
		if (!slot) throw new BusinessError('Ce travail n’est plus à cette date.');
		await tx.teamActionSlot.deleteMany({ where: { actionId: id, date: from } });
		await addSlot(tx, id, to, slot.minutes);
		return {
			minutes: slot.minutes,
			dueDate: await followPlaced(tx, action, board.viewer.memberId)
		};
	});
	return [
		`${formatEffort(minutes)} déplacées au ${longDay(to)}`,
		...warnings(dueDate, to, day, minutes)
	].join(', ');
}

export async function removeSlot(user: Reader, id: number, date: string, today = currentDay()) {
	const board = await loadBoard(user, today);
	const { action } = slotOf(board, id, date);
	await db().$transaction(async (tx) => {
		await tx.teamActionSlot.deleteMany({ where: { actionId: id, date } });
		if (action.dueFollows) await followPlaced(tx, action, board.viewer.memberId);
	});
}

export interface ReserveInput {
	memberId: number;
	label: string;
	from: string;
	to: string;
	minutes: number;
}

const longestDays = 60;

/** Keeps time for courses or supervision, only on the days with planned hours */
export async function reserveTime(user: Reader, input: ReserveInput, today = currentDay()) {
	const { memberId, from, to, minutes } = input;
	const label = input.label.trim();
	const board = await loadBoard(user, today);
	const member = board.members.get(memberId);
	if (!member?.employeeId || !mayPlan(board, memberId)) {
		throw new BusinessError('Choisissez une personne de la liste.', 'memberId');
	}
	if (!label) throw new BusinessError('Dites pour quoi.', 'label');
	if (!isIsoDate(from) || from < today) {
		throw new BusinessError('Choisissez aujourd’hui ou un jour à venir.', 'from');
	}
	if (!isIsoDate(to) || to < from) throw new BusinessError('La fin est avant le début.', 'to');
	if (to > addDays(from, longestDays)) throw new BusinessError('60 jours au plus à la fois.', 'to');
	if (minutes <= 0) throw new BusinessError('Écrivez par exemple 3 h.', 'minutes');
	const days = (await daysOfMembers(board, [member], from, to))
		.get(memberId)!
		.filter((day) => day.planned !== 0);
	if (!days.length) {
		throw new BusinessError('Aucune heure n’est prévue au planning sur ces jours.', 'from');
	}
	await db().$transaction(async (tx) => {
		const dates = days.map((day) => day.date);
		// The same reservation made twice replaces the first
		await tx.reservedTime.deleteMany({ where: { memberId, label, date: { in: dates } } });
		await tx.reservedTime.createMany({
			data: days.map((day) => ({
				memberId,
				label,
				date: day.date,
				minutes: Math.min(minutes, day.planned ?? minutes)
			}))
		});
	});
	return days.length;
}

export async function freeReserved(user: Reader, id: number) {
	const board = await loadBoard(user);
	const block = await db().reservedTime.findUnique({ where: { id } });
	if (!block || !mayPlan(board, block.memberId)) {
		throw new BusinessError('Cette réservation n’existe plus.');
	}
	await db().reservedTime.delete({ where: { id } });
}

/** The work still to be placed before a day, against what is free until then; null without a limit */
export async function loadUntil(board: Board, member: Member, until: string) {
	if (member.employeeId === null || until < board.today) return null;
	const days = (await daysOfMembers(board, [member], board.today, until)).get(member.id)!;
	if (!days.some((day) => day.hasPlan)) return null;
	return {
		left: [...board.actions.values()]
			.filter(
				(action) =>
					action.responsibleId === member.id && action.dueDate !== '' && action.dueDate <= until
			)
			.reduce((sum, action) => sum + minutesLeft(action), 0),
		free: days.reduce((sum, day) => sum + Math.max(0, freeOf(day) ?? 0), 0)
	};
}

/** Said once an action is given: it does not fit before its due date. Empty for anyone else's days */
export async function overload(user: Reader, ids: number[]) {
	const board = await loadBoard(user);
	const given = ids
		.map((id) => actionOf(board, id))
		.filter((action) => action.dueDate && mayPlan(board, action.responsibleId ?? 0))
		.sort(byDue);
	for (const { responsibleId, dueDate } of given) {
		const member = board.members.get(responsibleId!);
		const load = member && (await loadUntil(board, member, dueDate));
		if (load && load.left > load.free) {
			return ` Attention : d’ici le ${longDay(dueDate)}, ${member.name} a ${formatEffort(load.left)} à placer pour ${formatEffort(load.free)} libres.`;
		}
	}
	return '';
}

/** Work placed on days that no longer have hours, for the people whose hours were just changed */
async function misplacedMinutes(user: Reader, employeeId: number) {
	const board = await loadBoard(user);
	const member = [...board.members.values()].find((one) => one.employeeId === employeeId);
	if (!member || !mayPlan(board, member.id)) return 0;
	const slots = [...board.actions.values()]
		.filter((action) => action.responsibleId === member.id && isOpen(action))
		.flatMap((action) => action.slots.filter((slot) => slot.date >= board.today));
	const last = slots
		.map((slot) => slot.date)
		.sort()
		.at(-1);
	if (!last) return 0;
	const days = (await daysOfMembers(board, [member], board.today, last)).get(member.id)!;
	return slots
		.filter((slot) => days.find((day) => day.date === slot.date)?.planned === 0)
		.reduce((sum, slot) => sum + slot.minutes, 0);
}

/** The first day the work of an action can be put on, to open the right week; today when there is none */
export async function firstDay(board: Board, { responsibleId }: BoardAction) {
	const member = board.members.get(responsibleId ?? board.viewer.memberId ?? 0);
	if (!member || !mayPlan(board, member.id)) return board.today;
	const days = await daysOfMembers(board, [member], board.today, addDays(board.today, 28));
	return days.get(member.id)!.find((day) => day.planned !== 0)?.date ?? board.today;
}

/** Said once the hours of someone were changed; empty when no action is concerned */
export async function misplacedText(user: Reader | null, employeeId: number) {
	if (!user || !canSee(user.access, '/actions')) return '';
	if (!isEnabled('/actions', await disabledModules())) return '';
	const minutes = await misplacedMinutes(user, employeeId);
	return minutes
		? ` ${formatEffort(minutes)} d’actions sont placées des jours sans heures : replacez-les dans Équipe, « Agenda et temps ».`
		: '';
}
