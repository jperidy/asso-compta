import { error } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action, keepOrigin } from '#lib/server/forms';
import { getAllocation, groupChoices, updateAllocation } from '#lib/server/services/allocations';
import { formChoices } from '#lib/server/services/inventory';

export const load = async ({ params }) => {
	const allocation = await getAllocation(Number(params.id));
	if (!allocation) error(404, 'Rattachement introuvable.');
	const held = new Set(allocation.shares.map((share) => share.equipmentId));
	const { equipment } = await formChoices();
	return {
		allocation,
		free: equipment.filter((item) => item.state !== 'DISPOSED' && !held.has(item.id)),
		groups: await groupChoices()
	};
};

export const actions = {
	default: action(async (data, { params, cookies }) => {
		const id = Number(params.id);
		const row = await getAllocation(id);
		if (!row) error(404, 'Rattachement introuvable.');
		const added = data.getAll('equipment').map(Number);
		await updateAllocation(id, {
			amountCents: row.amountCents,
			label: row.label,
			targetKind: 'SELECTION',
			targetId: 0,
			mode: 'equal',
			picked: [...row.shares.map((share) => share.equipmentId), ...added]
		});
		redirectWith(
			cookies,
			keepOrigin(data, `/inventaire/affectations/${id}/repartition`),
			'Matériel ajouté : le montant est réparti à parts égales, ajustez les parts si besoin.'
		);
	})
};
