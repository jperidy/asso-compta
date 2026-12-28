import { action, files, id, parse } from '#lib/server/forms';
import { addDocuments, documentsOf, removeDocument } from '#lib/server/services/action-documents';
import { actionPage, reader } from '#lib/server/team-pages';

export const load = async ({ locals, params }) => {
	const { board, action } = await actionPage(locals.user, params.id, 'edit');
	const { own } = await documentsOf(board, action);
	return { id: action.id, title: action.title, documents: own };
};

export const actions = {
	attach: action(async (data, { locals, params }) => {
		const list = files(data);
		await addDocuments(reader(locals.user), Number(params.id), list);
		return { done: list.length > 1 ? 'Documents ajoutés.' : 'Document ajouté.' };
	}),
	detach: action(async (data, { locals, params }) => {
		await removeDocument(reader(locals.user), Number(params.id), parse({ file: id }, data).file);
		return { done: 'Document retiré.' };
	})
};
