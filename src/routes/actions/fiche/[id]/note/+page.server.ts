import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, parse, text } from '#lib/server/forms';
import { addNote } from '#lib/server/services/actions';
import { actionPage, reader } from '#lib/server/team-pages';

export const load = async ({ locals, params }) => {
	const { action } = await actionPage(locals.user, params.id);
	return { id: action.id, title: action.title };
};

export const actions = {
	default: action(async (data, { locals, params, cookies }) => {
		const id = Number(params.id);
		await addNote(reader(locals.user), id, parse({ text }, data).text);
		redirectWith(cookies, cameFrom(data, `/actions/fiche/${id}`), 'Note ajoutée.');
	})
};
