import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, parse, text } from '#lib/server/forms';
import { assemblyOr404 } from '#lib/server/inventory-page';
import { placeOf, readPlace } from '#lib/server/inventory-form';
import { dissolveAssembly, placeChoices, updateAssembly } from '#lib/server/services/inventory';

export const load = async ({ params }) => {
	const assembly = await assemblyOr404(params.id);
	return {
		assembly,
		place: placeOf(assembly),
		places: await placeChoices(assembly.id)
	};
};

export const actions = {
	save: action(async (data, { params, cookies }) => {
		const id = Number(params.id);
		const { name, notes } = parse({ name: text, notes: text }, data);
		await updateAssembly(id, { name, notes }, data.has('place') ? readPlace(data) : undefined);
		redirectWith(cookies, cameFrom(data, `/inventaire/ensembles/${id}`), 'Ensemble enregistré.');
	}),
	dissolve: action(async (_, { params, cookies }) => {
		const assembly = await assemblyOr404(params.id);
		await dissolveAssembly(assembly.id);
		redirectWith(
			cookies,
			assembly.parentId
				? `/inventaire/ensembles/${assembly.parentId}`
				: assembly.fleetId
					? `/inventaire/groupe/f${assembly.fleetId}`
					: assembly.categoryId
						? `/inventaire/groupe/c${assembly.categoryId}`
						: '/inventaire',
			'Ensemble dégroupé : ses équipements restent à leur place.'
		);
	})
};
