import { formatEffort, isOpen } from '#lib/domain/actions';
import { error } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom } from '#lib/server/forms';
import { overload } from '#lib/server/services/planning';
import { updateAction } from '#lib/server/services/actions';
import {
	actionForm,
	actionPage,
	equipmentChoices,
	readAction,
	reader
} from '#lib/server/team-pages';

export const load = async ({ locals, params }) => {
	const { board, action } = await actionPage(locals.user, params.id, 'edit');
	if (!isOpen(action)) error(409, 'Rouvrez l’action avant de la modifier.');
	const parent = action.parentId ? board.actions.get(action.parentId) : undefined;
	return {
		id: action.id,
		title: action.title,
		form: actionForm(board, {
			action,
			parent,
			equipment: await equipmentChoices(reader(locals.user), action.equipmentIds)
		})
	};
};

export const actions = {
	default: action(async (data, { locals, params, cookies }) => {
		const id = Number(params.id);
		const { lostMinutes, stillLate } = await updateAction(
			reader(locals.user),
			id,
			readAction(data)
		);
		redirectWith(
			cookies,
			cameFrom(data, `/actions/fiche/${id}`),
			(lostMinutes
				? `Action modifiée. ${formatEffort(lostMinutes)} de travail sont à replacer.`
				: 'Action modifiée.') +
				(stillLate ? ' Déjà commencée, elle reste notée en retard.' : '') +
				(await overload(reader(locals.user), [id]))
		);
	})
};
