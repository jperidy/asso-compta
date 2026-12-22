import { error } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, parse, text } from '#lib/server/forms';
import { placeChoices, createAssembly, formChoices } from '#lib/server/services/inventory';
import { readPlace } from '#lib/server/inventory-form';

export const load = async ({ url }) => {
	const chosen = url.searchParams.getAll('equipement').map(Number);
	const { equipment } = await formChoices();
	const free = equipment.filter((item) => !item.assemblyId && item.state !== 'DISPOSED');
	// An ensemble starts where its first record is, unless the page says otherwise
	const place =
		url.searchParams.get('dans') ??
		(() => {
			const first = free.find((item) => chosen.includes(item.id));
			return first?.fleetId ? `f${first.fleetId}` : first?.categoryId ? `c${first.categoryId}` : '';
		})();
	const places = await placeChoices();
	if (place && !places.some(([value]) => value === place)) {
		error(
			400,
			'On ne peut pas ranger un ensemble ici : les ensembles se rangent sur 3 niveaux au plus.'
		);
	}
	return {
		places,
		place,
		free,
		selected: chosen.filter((id) => free.some((item) => item.id === id))
	};
};

export const actions = {
	default: action(async (data, { cookies }) => {
		const { name, notes } = parse({ name: text, notes: text }, data);
		const id = await createAssembly(
			{ name, notes },
			readPlace(data),
			data.getAll('equipment').map(Number)
		);
		redirectWith(cookies, cameFrom(data, `/inventaire/ensembles/${id}`), 'Ensemble créé.');
	})
};
