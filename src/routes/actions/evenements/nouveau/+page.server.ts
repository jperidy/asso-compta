import { addDays } from '#lib/domain/dates';
import { eventTemplates } from '#lib/domain/team-events';
import { shortDay } from '#lib/domain/day-names';
import { redirectWith } from '#lib/server/flash';
import { action, checkbox, parse, text } from '#lib/server/forms';
import { createEvent, modelActions, type EventModel } from '#lib/server/services/team-events';
import { choosable } from '#lib/server/services/team-board';
import { calendarOf, directorBoard, readEvent, reader } from '#lib/server/team-pages';
import { plural } from '#lib/domain/actions';

const modelOf = (key: string): EventModel => {
	const past = /^e(\d+)$/.exec(key);
	if (past) return { eventId: Number(past[1]) };
	return Object.hasOwn(eventTemplates, key) ? { template: key } : null;
};

export const load = async ({ locals, url }) => {
	const board = await directorBoard(locals.user);
	const past = [...board.events.values()].filter((event) => event.closedOn).reverse();
	const from = past.find((event) => event.id === Number(url.searchParams.get('reprendre')));
	const models = [
		...past.map((event) => ({
			key: `e${event.id}`,
			label: `Comme « ${event.name} », ${shortDay(event.startDate)} ${event.startDate.slice(0, 4)}`,
			changeNote: event.changeNote
		})),
		...Object.entries(eventTemplates).map(([key, { label }]) => ({
			key,
			label: `Modèle : ${label}`,
			changeNote: ''
		}))
	];
	return {
		school: (await calendarOf(addDays(board.today, -365), addDays(board.today, 730))).school,
		people: choosable(board),
		today: board.today,
		chosen: from ? `e${from.id}` : '',
		values: {
			name: from?.name ?? '',
			startDate: '',
			endDate: '',
			responsibleId:
				from && board.members.get(from.responsibleId)?.available
					? from.responsibleId
					: board.viewer.memberId
		},
		models: models.map((model) => ({
			...model,
			actions: modelActions(board, modelOf(model.key)).map(({ title, offset, repeated }) => ({
				title,
				offset,
				repeated: Boolean(repeated)
			}))
		}))
	};
};

export const actions = {
	default: action(async (data, { locals, cookies }) => {
		const { model, catchUp } = parse({ model: text, catchUp: checkbox }, data);
		const { id, count } = await createEvent(
			reader(locals.user),
			readEvent(data),
			modelOf(model),
			catchUp
		);
		redirectWith(
			cookies,
			`/actions/evenements/${id}`,
			count
				? `Événement créé avec ${plural(count, 'action')}. Confiez-les ou ajustez-les.`
				: 'Événement créé.'
		);
	})
};
