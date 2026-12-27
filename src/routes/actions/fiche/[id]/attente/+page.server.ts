import { addDays } from '#lib/domain/dates';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, date, parse, required } from '#lib/server/forms';
import { waitAction } from '#lib/server/services/actions';
import { actionPage, reader } from '#lib/server/team-pages';

export const load = async ({ locals, params }) => {
	const { board, action } = await actionPage(locals.user, params.id, 'edit');
	return {
		today: board.today,
		inAWeek: addDays(board.today, 7),
		id: action.id,
		title: action.title,
		reason: action.waitReason
	};
};

export const actions = {
	default: action(async (data, { locals, params, cookies }) => {
		const id = Number(params.id);
		await waitAction(reader(locals.user), id, parse({ reason: required, remindDate: date }, data));
		redirectWith(cookies, cameFrom(data, `/actions/fiche/${id}`), 'Action en attente.');
	})
};
