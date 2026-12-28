import { error } from '@sveltejs/kit';
import { z } from 'zod';
import {
	actionNatures,
	byDue,
	formatEffort,
	isOpen,
	parseEffort,
	type ActionNature
} from '#lib/domain/actions';
import {
	choiceOf,
	rankedDays,
	ranks,
	repetitionKeys,
	repetitionUnits,
	repetitions,
	ruleOf,
	type RepetitionUnit
} from '#lib/domain/repetition';
import { shortDay } from '#lib/domain/day-names';
import { isIsoDate } from '#lib/domain/dates';
import { canSee } from '#lib/domain/permissions';
import { isEventOpen } from '#lib/domain/team-events';
import { publicHolidays } from '#lib/domain/worktime';
import { schoolHolidaysBetween } from './services/school-holidays';
import { BusinessError } from './errors';
import { db } from './db';
import {
	checkbox,
	date,
	email,
	id,
	optionalCount,
	optionalDate,
	optionalId,
	parse,
	required,
	text
} from './forms';
import { groupChoices } from './services/allocations';
import { freeMaintenances } from './services/action-maintenance';
import { mayCoverEquipment, waitsInCircle, type ActionInput } from './services/actions';
import { formChoices } from './services/inventory';
import { disabledModules } from './organization';
import { isEnabled } from '#lib/domain/modules';
import {
	canEdit,
	choosable,
	leadsEvent,
	loadBoard,
	type Board,
	type BoardAction
} from './services/team-board';
import type { Reader } from './services/team';
import type { EventInput } from './services/team-events';

export function reader(user: Reader | null): Reader {
	if (!user) error(403, 'Connectez-vous.');
	return user;
}

export const board = (user: Reader | null) => loadBoard(reader(user));

/** The board and the action of a page; a page that changes it needs the right to */
export async function actionPage(user: Reader | null, id: string, need: 'read' | 'edit' = 'read') {
	const found = await board(user);
	const action = found.actions.get(Number(id));
	if (!action) error(404, 'Cette action n’existe pas.');
	if (need === 'edit' && !canEdit(found, action)) {
		error(403, 'Cette action est suivie par quelqu’un d’autre.');
	}
	return { board: found, action };
}

export async function directorBoard(user: Reader | null) {
	const found = await board(user);
	if (!found.viewer.director) error(403, 'Réservé à la direction.');
	return found;
}

/** What is special about the days of a period: public and school holidays, for every zone */
export async function calendarOf(from: string, to: string) {
	const years = [...new Set([from.slice(0, 4), to.slice(0, 4)])].map(Number);
	return {
		holidays: Object.fromEntries(
			years
				.flatMap((year) => [...publicHolidays(year)])
				.filter(([date]) => date >= from && date <= to)
		) as Record<string, string>,
		school: await schoolHolidaysBetween(from, to)
	};
}

export function effort(data: FormData, name: string, label: string) {
	const value = String(data.get(name) ?? '').trim();
	if (!value) return null;
	const minutes = parseEffort(value);
	if (minutes === null) {
		throw new BusinessError(`${label} : écrivez par exemple 2 h ou 45 min.`, name);
	}
	return minutes;
}

export function readAction(data: FormData): ActionInput {
	const input = parse(
		{
			title: required,
			description: text,
			nature: z.enum(Object.keys(actionNatures) as [ActionNature, ...ActionNature[]]),
			personId: optionalId.optional(),
			dueDate: optionalDate,
			eventId: optionalId,
			role: z.enum(['required', 'useful', 'after']).default('useful'),
			repetition: z.enum(repetitionKeys, 'Faites un choix.').default('non'),
			every: optionalCount,
			unit: z
				.enum(Object.keys(repetitionUnits) as [RepetitionUnit, ...RepetitionUnit[]])
				.default('semaine'),
			rank: z.enum(ranks.map(([value]) => value)).default('0'),
			rankDay: z.enum(rankedDays.map(([value]) => value)).default('1'),
			until: optionalDate,
			maintenanceId: optionalId.optional(),
			// Empty lists are not sent: says that the equipment was asked
			withEquipment: checkbox
		},
		data
	);
	const { withEquipment, repetition, every, unit, rank, rankDay, until, ...rest } = input;
	if (repetition === 'autre' && (!every || every > 99)) {
		throw new BusinessError('Indiquez un nombre de 1 à 99.', 'every');
	}
	return {
		...rest,
		repetition: ruleOf({
			key: repetition,
			every: every ?? 1,
			unit,
			weekdays: data.getAll('weekdays').map(String),
			rank: Number(rank),
			rankDay,
			until: until ?? ''
		}),
		afterIds: data.getAll('afterIds').map(Number),
		groupKeys: data.getAll('groupKeys').map(String),
		equipmentIds: withEquipment ? data.getAll('equipment').map(Number) : undefined,
		dueDate: input.dueDate ?? '',
		estimatedMinutes: effort(data, 'estimated', 'Durée estimée') ?? 0,
		watcherIds: data.getAll('watcherIds').map(Number)
	};
}

/** The records an action can take care of; null for someone who does not write in the inventory */
export async function equipmentChoices(user: Reader, kept: number[] = []) {
	if (!mayCoverEquipment(user) || !isEnabled('/inventaire', await disabledModules())) return null;
	const [{ equipment }, groups] = await Promise.all([formChoices(), groupChoices()]);
	return {
		items: equipment
			.filter((item) => item.state !== 'DISPOSED' || kept.includes(item.id))
			.map(({ id, name, reference, group }) => ({ id, name, reference, group })),
		groups
	};
}

export type EquipmentChoices = Awaited<ReturnType<typeof equipmentChoices>>;

/** The planned maintenance an action is made from, with the same one on other records */
export async function maintenanceSource(id: number) {
	const lines = id ? await freeMaintenances(id) : [];
	const [first] = lines;
	return first
		? {
				id,
				title: first.label,
				date: first.date,
				notes: first.notes,
				equipmentIds: lines.map((line) => line.equipmentId)
			}
		: null;
}

/** Everything the form of an action needs, for a new one or an existing one */
export function actionForm(
	found: Board,
	{
		action,
		parent,
		eventId = null,
		dueDate = '',
		equipment = null,
		maintenance = null
	}: {
		action?: BoardAction;
		parent?: BoardAction;
		eventId?: number | null;
		dueDate?: string;
		equipment?: EquipmentChoices;
		maintenance?: Awaited<ReturnType<typeof maintenanceSource>>;
	}
) {
	const { viewer, members, events } = found;
	const event = action?.eventId ?? parent?.eventId ?? eventId;
	const leads = !viewer.director && (action ? !action.responsibleId : leadsEvent(found, event));
	const others = [...found.actions.values()].filter(
		(other) =>
			action?.afterIds.includes(other.id) ||
			(isOpen(other) && !waitsInCircle(found, action?.id ?? null, parent?.id ?? null, other.id))
	);
	const fixedId = action?.responsibleId ?? viewer.memberId;
	return {
		/** `any`: the direction; `propose`: the lead of an event; `fixed`: nobody else can be chosen */
		choice: viewer.director ? ('any' as const) : leads ? ('propose' as const) : ('fixed' as const),
		fixedName: fixedId ? (members.get(fixedId)?.name ?? '') : '',
		mayRequire: viewer.director || Boolean(action?.required),
		people: choosable(
			found,
			action?.responsibleId,
			action?.proposedId,
			...(action?.watcherIds ?? [])
		),
		events: [...events.values()]
			.filter((one) => isEventOpen(one) || one.id === event)
			.map((one) => ({ id: one.id, label: `${one.name}, ${shortDay(one.startDate)}` })),
		others: others.sort(byDue).map((other) => ({
			id: other.id,
			title: other.title,
			/** Chosen before, and over since */
			over: isOpen(other) ? '' : other.status === 'DONE' ? 'terminée' : 'annulée',
			dueDate: other.dueDate,
			eventId: other.eventId,
			event: events.get(other.eventId ?? 0)?.name ?? '',
			responsible: members.get(other.responsibleId ?? 0)?.name ?? ''
		})),
		today: found.today,
		parent: parent ? { id: parent.id, title: parent.title } : null,
		equipment,
		maintenanceId: maintenance?.id ?? null,
		values: {
			title: action?.title ?? maintenance?.title ?? '',
			description: action?.description ?? maintenance?.notes ?? '',
			nature:
				action?.nature ??
				(maintenance ? 'MAINTENANCE' : parent?.nature) ??
				('ORGANISATION' as ActionNature),
			personId: action
				? (action.responsibleId ?? (leads ? action.proposedId : null))
				: viewer.director
					? null
					: viewer.memberId,
			proposedName:
				action?.proposedId && !action.responsibleId
					? (members.get(action.proposedId)?.name ?? '')
					: '',
			dueDate: action ? action.dueDate : (maintenance?.date ?? (isIsoDate(dueDate) ? dueDate : '')),
			estimated: action ? formatEffort(action.estimatedMinutes) : '',
			watcherIds: action?.watcherIds ?? [],
			eventId: event ?? null,
			role: action
				? action.afterEvent
					? 'after'
					: action.required
						? 'required'
						: 'useful'
				: viewer.director
					? 'required'
					: 'useful',
			repetition: choiceOf(action ?? repetitions.non),
			afterIds: action?.afterIds ?? [],
			groupKeys: action?.groupKeys ?? [],
			equipmentIds: action?.equipmentIds ?? maintenance?.equipmentIds ?? []
		}
	};
}

export type ActionFormData = ReturnType<typeof actionForm>;

export const readMember = (data: FormData) =>
	parse({ name: required, email, personId: optionalId, hidden: checkbox, summary: checkbox }, data);

/** The records of Contacts not yet tied to someone else of the team */
export async function contactChoices(user: Reader, found: Board, kept: number | null = null) {
	const allowed = canSee(user.access, '/adherents');
	const taken = new Set([...found.members.values()].map((member) => member.personId));
	const people = await db().person.findMany({
		where: {
			OR: [...(allowed ? [{ active: true, kind: 'INDIVIDUAL' as const }] : []), { id: kept ?? 0 }]
		},
		select: { id: true, firstName: true, lastName: true },
		orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }]
	});
	return people
		.filter((person) => person.id === kept || !taken.has(person.id))
		.map(({ id, firstName, lastName }) => ({ id, name: `${lastName} ${firstName}`.trim() }));
}

export async function eventPage(
	user: Reader | null,
	id: string,
	need: 'read' | 'director' = 'read'
) {
	const found = need === 'director' ? await directorBoard(user) : await board(user);
	const event = found.events.get(Number(id));
	if (!event) error(404, 'Cet événement n’existe pas.');
	return { board: found, event };
}

export const readEvent = (data: FormData): EventInput => {
	const input = parse(
		{ name: required, startDate: date, endDate: optionalDate, responsibleId: id },
		data
	);
	return { ...input, endDate: input.endDate ?? '' };
};
