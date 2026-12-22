import { error } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { classifyEquipment, classification, formChoices } from '#lib/server/services/inventory';

async function target(key: string) {
	for (const category of await classification()) {
		if (key === `c${category.id}`) {
			return { name: category.name, to: { categoryId: category.id, fleetId: null } };
		}
		const fleet = category.fleets.find((each) => key === `f${each.id}`);
		if (fleet) {
			return {
				name: `${category.name} · ${fleet.name}`,
				to: { categoryId: category.id, fleetId: fleet.id }
			};
		}
	}
	error(404, 'Famille ou parc introuvable.');
}

export const load = async ({ params }) => {
	const group = await target(params.key);
	const { equipment } = await formChoices();
	return {
		key: params.key,
		name: group.name,
		// What is in an ensemble follows it; what is already in the group has nothing to join
		free: equipment.filter(
			(item) =>
				!item.assemblyId &&
				!(item.state === 'DISPOSED') &&
				(group.to.fleetId
					? item.fleetId !== group.to.fleetId
					: item.categoryId !== group.to.categoryId || item.fleetId !== null)
		)
	};
};

export const actions = {
	default: action(async (data, { params, cookies }) => {
		const group = await target(params.key);
		const count = await classifyEquipment(data.getAll('equipment').map(Number), group.to);
		redirectWith(cookies, `/inventaire/groupe/${params.key}`, `${count} matériel(s) rattaché(s).`);
	})
};
