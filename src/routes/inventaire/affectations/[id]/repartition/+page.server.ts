import { error } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom } from '#lib/server/forms';
import { readParts } from '#lib/server/shares';
import { getAllocation, updateAllocation } from '#lib/server/services/allocations';

export const load = async ({ params }) => {
	const allocation = await getAllocation(Number(params.id));
	if (!allocation) error(404, 'Rattachement introuvable.');
	return { allocation };
};

export const actions = {
	default: action(async (data, { params, cookies }) => {
		const id = Number(params.id);
		const row = await getAllocation(id);
		if (!row) error(404, 'Rattachement introuvable.');
		await updateAllocation(id, {
			amountCents: row.amountCents,
			label: row.label,
			targetKind: row.targetKind,
			targetId: row.targetId,
			mode: 'free',
			typed: readParts(data)
		});
		redirectWith(
			cookies,
			cameFrom(data, `/inventaire/affectations/${id}`),
			'Répartition enregistrée.'
		);
	})
};
