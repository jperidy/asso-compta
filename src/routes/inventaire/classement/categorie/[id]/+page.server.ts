import { error } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, parse, required } from '#lib/server/forms';
import { classification, deleteCategory, saveCategory } from '#lib/server/services/inventory';

const list = '/inventaire/classement';
const existing = (id: string) => (id === 'nouvelle' ? undefined : Number(id));

export const load = async ({ params }) => {
	const category = (await classification()).find((each) => each.id === existing(params.id));
	if (!category && params.id !== 'nouvelle') error(404, 'Famille introuvable.');
	return { category: category ?? null };
};

export const actions = {
	save: action(async (data, { params, cookies }) => {
		const { name } = parse({ name: required.max(190) }, data);
		await saveCategory(name, existing(params.id));
		redirectWith(cookies, cameFrom(data, list), 'Famille enregistrée.');
	}),
	delete: action(async (_, { params, cookies }) => {
		await deleteCategory(Number(params.id));
		redirectWith(cookies, list, 'Famille supprimée.');
	})
};
