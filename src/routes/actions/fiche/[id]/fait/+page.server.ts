import { formatEffort, isOpen } from '#lib/domain/actions';
import { fullDay } from '#lib/domain/day-names';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, date, parse, text } from '#lib/server/forms';
import { finishAction, mayCoverEquipment } from '#lib/server/services/actions';
import {
	childrenOf,
	comesBack,
	freedBy,
	nextDate,
	viewAction
} from '#lib/server/services/team-board';
import { shortList } from '#lib/domain/inventory';
import { actionPage, board as boardFor, effort, reader } from '#lib/server/team-pages';

export const load = async ({ locals, params }) => {
	const { board, action } = await actionPage(locals.user, params.id, 'edit');
	return {
		today: board.today,
		action: viewAction(board, action),
		estimate: formatEffort(action.estimatedMinutes),
		remaining: childrenOf(board, action.id)
			.filter(isOpen)
			.map((child) => viewAction(board, child)),
		next: comesBack(action) ? nextDate(board, action) : '',
		until: comesBack(action) ? action.repeatUntil : '',
		mayNoteEach: action.equipmentLeft.length > 1 && mayCoverEquipment(reader(locals.user))
	};
};

export const actions = {
	default: action(async (data, { locals, params, cookies }) => {
		const id = Number(params.id);
		const { doneDate, comment } = parse({ doneDate: date, comment: text }, data);
		const spentMinutes = effort(data, 'spent', 'Temps passé');
		const { nextDate } = await finishAction(reader(locals.user), id, {
			doneDate,
			comment,
			spentMinutes
		});
		const freed = freedBy(await boardFor(locals.user), id);
		redirectWith(
			cookies,
			cameFrom(data, `/actions/fiche/${id}`),
			[
				'Action faite.',
				nextDate && `La suivante est prévue le ${fullDay(nextDate)}.`,
				freed.length && `Peu${freed.length > 1 ? 'ven' : ''}t commencer : ${shortList(freed)}.`
			]
				.filter(Boolean)
				.join(' ')
		);
	})
};
