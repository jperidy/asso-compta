import { error } from '@sveltejs/kit';
import { today } from '#lib/domain/dates';
import { redirectWith } from '#lib/server/flash';
import {
	action,
	cameFrom,
	checkbox,
	keepOrigin,
	optionalHundredths,
	parse,
	pastDate,
	text
} from '#lib/server/forms';
import { readLink } from '#lib/server/inventory-form';
import { equipmentOr404 } from '#lib/server/inventory-page';
import { completeMaintenance, plannedTogether } from '#lib/server/services/inventory';

export const load = async ({ params }) => {
	const item = await equipmentOr404(params.id);
	const event = item.events.find((e) => e.id === Number(params.event));
	if (!event?.planned) error(404, 'Cette maintenance n’est plus à faire.');
	const others = await plannedTogether(event.id);
	return { item, event, others: others.map((other) => other.equipment.name), today: today() };
};

export const actions = {
	default: action(async (data, { params, cookies }) => {
		const { cost, together, ...input } = parse(
			{ date: pastDate, cost: optionalHundredths, notes: text, together: checkbox },
			data
		);
		const eventId = Number(params.event);
		const count = await completeMaintenance(
			Number(params.id),
			eventId,
			{ ...input, ...readLink(data), costCents: cost || null },
			{ together }
		);
		if (data.get('next') === 'search') {
			redirectWith(
				cookies,
				keepOrigin(data, `/inventaire/factures?pour=journal-${eventId}`),
				'Maintenance faite.'
			);
		}
		redirectWith(
			cookies,
			cameFrom(data, `/inventaire/${params.id}`),
			count > 1 ? `Maintenance faite sur ${count} matériels.` : 'Maintenance faite.'
		);
	})
};
