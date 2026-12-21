import { error } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, id, parse, required } from '#lib/server/forms';
import { classification, deleteFleet, saveFleet } from '#lib/server/services/inventory';

const list = '/inventaire/classement';
const existing = (value: string) => (value === 'nouvelle' ? undefined : Number(value));

export const load = async ({ params, url }) => {
	const categories = await classification();
	const fleet = categories
		.flatMap((category) => category.fleets)
		.find((each) => each.id === existing(params.id));
	if (!fleet && params.id !== 'nouvelle') error(404, 'Parc introuvable.');
	return {
		fleet: fleet ?? null,
		categoryId: fleet?.categoryId ?? (Number(url.searchParams.get('categorie')) || ''),
		categories: categories.map((category): [number, string] => [category.id, category.name])
	};
};

export const actions = {
	save: action(async (data, { params, cookies }) => {
		const input = parse({ name: required.max(190), categoryId: id }, data);
		const current = existing(params.id);
		const fleet = await saveFleet(input.name, input.categoryId, current);
		const back = cameFrom(data, list);
		// A new fleet is empty: offer at once to put existing equipment in it, unless the task began elsewhere
		if (!current && back === list) {
			redirectWith(
				cookies,
				`/inventaire/groupe/f${fleet.id}/associer`,
				'Parc créé : rangez-y le matériel existant.'
			);
		}
		redirectWith(cookies, back, current ? 'Parc enregistré.' : 'Parc créé.');
	}),
	delete: action(async (_, { params, cookies }) => {
		await deleteFleet(Number(params.id));
		redirectWith(cookies, list, 'Parc supprimé.');
	})
};
