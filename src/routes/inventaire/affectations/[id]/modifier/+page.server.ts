import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { readTarget, targetKey } from '#lib/domain/allocation';
import { BusinessError } from '#lib/server/errors';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, hundredths, parse, text } from '#lib/server/forms';
import {
	allocationTargets,
	deleteAllocation,
	getAllocation,
	groupChoices,
	updateAllocation
} from '#lib/server/services/allocations';
import { formChoices } from '#lib/server/services/inventory';

export const load = async ({ params }) => {
	const allocation = await getAllocation(Number(params.id));
	if (!allocation) error(404, 'Rattachement introuvable.');
	return {
		allocation,
		target: targetKey(allocation.targetKind, allocation.targetId),
		targets: await allocationTargets(),
		equipment: (await formChoices()).equipment.filter((item) => item.state !== 'DISPOSED'),
		groups: await groupChoices()
	};
};

export const actions = {
	save: action(async (data, { params, cookies }) => {
		const id = Number(params.id);
		const input = parse(
			{
				amount: hundredths,
				target: z.string().min(1, 'Choisissez une cible.'),
				mode: z.enum(['equal', 'value']),
				label: text
			},
			data
		);
		const target = readTarget(input.target);
		if (!target) throw new BusinessError('Choisissez une cible.');
		await updateAllocation(id, {
			amountCents: input.amount,
			label: input.label,
			targetKind: target.kind,
			targetId: target.id,
			mode: input.mode,
			picked: data.getAll('equipment').map(Number)
		});
		redirectWith(
			cookies,
			cameFrom(data, `/inventaire/affectations/${id}`),
			'Rattachement enregistré.'
		);
	}),
	remove: action(async (data, { params, cookies }) => {
		await deleteAllocation(Number(params.id));
		redirectWith(cookies, cameFrom(data, '/inventaire/affectations'), 'Rattachement supprimé.');
	})
};
