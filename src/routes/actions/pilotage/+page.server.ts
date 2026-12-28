import {
	actionNatures,
	byDue,
	formatEffort,
	inPeriod,
	inSituation,
	isOpen,
	isSituation,
	periodBounds,
	periodDates,
	periods,
	plural,
	situations,
	type Period,
	type PeriodDate,
	type Situation
} from '#lib/domain/actions';
import { isIsoDate } from '#lib/domain/dates';
import { shortDay } from '#lib/domain/day-names';
import { paginate } from '#lib/domain/pages';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, id, parse } from '#lib/server/forms';
import { overload } from '#lib/server/services/planning';
import { assignActions } from '#lib/server/services/actions';
import {
	choosable,
	isRelay,
	seesTime,
	viewAction,
	type BoardAction
} from '#lib/server/services/team-board';
import { board as boardFor, reader } from '#lib/server/team-pages';

const fold = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const sorts = {
	echeance: 'Échéance',
	action: 'Action',
	responsable: 'Responsable',
	duree: 'Durée, la plus longue d’abord',
	projet: 'Projet'
} as const;

const tiles: Situation[] = ['late', 'risk', 'week', 'WAIT', 'unassigned', 'undated'];

export const load = async ({ locals, url }) => {
	const board = await boardFor(locals.user);
	const { today, viewer, members, events, around } = board;
	const param = (name: string) => url.searchParams.get(name) ?? '';
	const dateParam = (name: string) => (isIsoDate(param(name)) ? param(name) : '');
	const chosen = Object.hasOwn(periods, param('periode')) ? (param('periode') as Period) : null;
	const bounds = chosen
		? periodBounds(chosen, today)
		: { from: dateParam('du'), to: dateParam('au') };
	// A period already over is looked at with what was done in it
	const usual = bounds.to && bounds.to < today ? '' : 'open';
	const asked = url.searchParams.get('situation');
	const situation = asked === null ? usual : isSituation(asked) ? asked : '';
	const by = Object.hasOwn(periodDates, param('par')) ? (param('par') as PeriodDate) : 'echeance';
	const sort = Object.hasOwn(sorts, param('tri'))
		? (param('tri') as keyof typeof sorts)
		: 'echeance';
	const filters = {
		q: param('q').trim(),
		person: param('responsable'),
		situation,
		nature: Object.hasOwn(actionNatures, param('nature')) ? param('nature') : '',
		event: param('projet'),
		period: chosen ?? '',
		...bounds,
		by,
		sort
	};

	const nameOf = (memberId: number | null) => (memberId && members.get(memberId)?.name) || '';
	const eventOf = (action: BoardAction) =>
		(action.eventId && events.get(action.eventId)?.name) || '';
	const order: Record<keyof typeof sorts, (a: BoardAction, b: BoardAction) => number> = {
		echeance: () => 0,
		action: (a, b) => a.title.localeCompare(b.title, 'fr'),
		responsable: (a, b) =>
			(nameOf(a.responsibleId) || '~').localeCompare(nameOf(b.responsibleId) || '~', 'fr'),
		duree: (a, b) => b.estimatedMinutes - a.estimatedMinutes,
		projet: (a, b) => (eventOf(a) || '~').localeCompare(eventOf(b) || '~', 'fr')
	};
	const all = [...board.actions.values()];
	const words = fold(filters.q).split(/\s+/).filter(Boolean);
	const found = all
		.filter((action) => {
			const text = fold([action.title, action.description, ...action.equipment].join(' '));
			return (
				words.every((word) => text.includes(word)) &&
				(!filters.person || String(action.responsibleId ?? 'aucun') === filters.person) &&
				(!situation || inSituation(action, situation, around)) &&
				(!filters.nature || action.nature === filters.nature) &&
				(!filters.event || String(action.eventId ?? 'aucun') === filters.event) &&
				inPeriod(action, { ...bounds, by }) &&
				(by !== 'travail' || !(bounds.from || bounds.to) || seesTime(board, action))
			);
		})
		.sort((a, b) => order[sort](a, b) || byDue(a, b));
	const { items, ...pages } = paginate(found, Number(param('page')));
	return {
		director: viewer.director,
		/** Of people without an account, that this reader follows for them */
		relayed: all.some((action) => isOpen(action) && isRelay(board, action)),
		contributes: viewer.contributes,
		filters,
		sorts,
		tiles: tiles.map((id) => ({
			id,
			label: situations[id],
			count: all.filter((action) => inSituation(action, id, around)).length,
			alert: id === 'late' || id === 'unassigned'
		})),
		people: choosable(board, ...all.map((action) => action.responsibleId)),
		assignable: choosable(board),
		events: [...events.values()]
			.reverse()
			.map((event) => ({ id: event.id, label: `${event.name}, ${shortDay(event.startDate)}` })),
		minutes: found.reduce((sum, action) => sum + action.estimatedMinutes, 0),
		actions: items.map((action) => viewAction(board, action)),
		pages
	};
};

export const actions = {
	assign: action(async (data, { locals, cookies, url }) => {
		const { personId } = parse({ personId: id }, data);
		const ids = data.getAll('action').map(Number);
		const { count, name, lostMinutes } = await assignActions(reader(locals.user), ids, personId);
		const lost = lostMinutes ? ` ${formatEffort(lostMinutes)} de travail sont à replacer.` : '';
		const query = new URLSearchParams(url.search);
		query.delete('/assign');
		redirectWith(
			cookies,
			cameFrom(data, `/actions/pilotage${query.size ? `?${query}` : ''}`),
			`${plural(count, 'action confiée', 'actions confiées')} à ${name}.${lost}${await overload(reader(locals.user), ids)}`
		);
	})
};
