import { isOpen } from '#lib/domain/actions';
import { fullDay } from '#lib/domain/day-names';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, parse, required } from '#lib/server/forms';
import { cancelAction } from '#lib/server/services/actions';
import { childrenOf, comesBack, nextDate, waitingFor } from '#lib/server/services/team-board';
import { actionPage, reader } from '#lib/server/team-pages';
import { z } from 'zod';

export const load = async ({ locals, params }) => {
	const { board, action } = await actionPage(locals.user, params.id, 'edit');
	return {
		id: action.id,
		title: action.title,
		next: comesBack(action) ? nextDate(board, action) : '',
		equipped: action.equipment.length > 0,
		required: action.required,
		waiting: waitingFor(board, action.id).map((one) => one.title),
		children: childrenOf(board, action.id).filter(isOpen).length
	};
};

export const actions = {
	default: action(async (data, { locals, params, cookies }) => {
		const id = Number(params.id);
		const { reason, next } = parse(
			{ reason: required, next: z.enum(['skip', 'stop']).default('stop') },
			data
		);
		const { nextDate } = await cancelAction(reader(locals.user), id, {
			reason,
			skip: next === 'skip'
		});
		redirectWith(
			cookies,
			cameFrom(data, `/actions/fiche/${id}`),
			nextDate
				? `Action annulée. La suivante est prévue le ${fullDay(nextDate)}.`
				: 'Action annulée.'
		);
	})
};
