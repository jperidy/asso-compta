import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, optionalId, parse } from '#lib/server/forms';
import { equipmentOr404 } from '#lib/server/inventory-page';
import { assemblyChoices, setAssembly } from '#lib/server/services/inventory';

export const load = async ({ params }) => {
	return {
		item: await equipmentOr404(params.id),
		assemblies: await assemblyChoices()
	};
};

export const actions = {
	default: action(async (data, { params, cookies }) => {
		const { assemblyId } = parse({ assemblyId: optionalId }, data);
		await setAssembly(Number(params.id), assemblyId);
		redirectWith(
			cookies,
			cameFrom(data, `/inventaire/${params.id}`),
			assemblyId ? 'Matériel mis dans l’ensemble.' : 'Matériel retiré de son ensemble.'
		);
	})
};
