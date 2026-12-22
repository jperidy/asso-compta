import { redirectWith } from '#lib/server/flash';
import { action, cameFrom } from '#lib/server/forms';
import { assemblyOr404 } from '#lib/server/inventory-page';
import { addToAssembly, formChoices } from '#lib/server/services/inventory';

export const load = async ({ params }) => {
	const assembly = await assemblyOr404(params.id);
	const { equipment } = await formChoices();
	return {
		assembly,
		free: equipment.filter((item) => !item.assemblyId && item.state !== 'DISPOSED')
	};
};

export const actions = {
	default: action(async (data, { params, cookies }) => {
		await addToAssembly(Number(params.id), data.getAll('equipment').map(Number));
		redirectWith(
			cookies,
			cameFrom(data, `/inventaire/ensembles/${params.id}`),
			'Équipements ajoutés.'
		);
	})
};
