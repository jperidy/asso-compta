import { error } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action, id, parse, required } from '#lib/server/forms';
import { classification, deleteFleet, saveFleet } from '#lib/server/services/inventory';

const list = '/inventaire/classement';
const existing = (value: string) => (value === 'nouvelle' ? undefined : Number(value));

export const load = async ({ params, url }) => {
	const categories = await classification();
	const fleet = categories
		.flatMap((category) => category.fleets)
		.find((each) => each.id === existing(params.id));
	if (!fleet && params.id !== 'nouvelle') error(404, 'Flotte introuvable.');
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
		// A new fleet is empty: offer at once to put existing equipment in it
		if (!current) {
			redirectWith(
				cookies,
				`/inventaire/groupe/f${fleet.id}/associer`,
				'Flotte créée : rangez-y le matériel existant.'
			);
		}
		redirectWith(cookies, list, 'Flotte enregistrée.');
	}),
	delete: action(async (_, { params, cookies }) => {
		await deleteFleet(Number(params.id));
		redirectWith(cookies, list, 'Flotte supprimée.');
	})
};
