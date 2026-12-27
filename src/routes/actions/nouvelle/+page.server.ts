import { error } from '@sveltejs/kit';
import { canEdit } from '#lib/server/services/team-board';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom } from '#lib/server/forms';
import { createAction, mayCoverEquipment } from '#lib/server/services/actions';
import {
	actionForm,
	board as boardFor,
	equipmentChoices,
	maintenanceSource,
	reader,
	readAction
} from '#lib/server/team-pages';

export const load = async ({ locals, url }) => {
	const board = await boardFor(locals.user);
	const parent = board.actions.get(Number(url.searchParams.get('parent')));
	if (parent && (!canEdit(board, parent) || parent.parentId)) {
		error(403, 'Vous ne pouvez pas ajouter de sous-action ici.');
	}
	const user = reader(locals.user);
	return {
		form: actionForm(board, {
			equipment: await equipmentChoices(user),
			maintenance: mayCoverEquipment(user)
				? await maintenanceSource(Number(url.searchParams.get('maintenance')))
				: null,
			parent,
			eventId: Number(url.searchParams.get('evenement')) || null,
			dueDate: url.searchParams.get('date') ?? ''
		})
	};
};

export const actions = {
	default: action(async (data, { locals, cookies, url }) => {
		const parentId = Number(url.searchParams.get('parent')) || null;
		const created = await createAction(reader(locals.user), readAction(data), parentId);
		redirectWith(cookies, cameFrom(data, `/actions/fiche/${created.id}`), 'Action créée.');
	})
};
