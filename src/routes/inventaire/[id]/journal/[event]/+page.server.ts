import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { today } from '#lib/domain/dates';
import { withOrigin } from '#lib/domain/navigation';
import { redirectWith } from '#lib/server/flash';
import {
	action,
	cameFrom,
	date,
	optionalHundredths,
	parse,
	pastDate,
	required,
	text
} from '#lib/server/forms';
import { equipmentOr404 } from '#lib/server/inventory-page';
import { readLink } from '#lib/server/inventory-form';
import {
	addEvents,
	formChoices,
	linkedInvoice,
	removeEvent,
	saveEvent
} from '#lib/server/services/inventory';

const eventId = (value: string) => (value === 'nouveau' ? undefined : Number(value));

export const load = async ({ params }) => {
	const item = await equipmentOr404(params.id);
	const id = eventId(params.event);
	const event = id === undefined ? null : item.events.find((e) => e.id === id);
	if (event === undefined) error(404, 'Ligne du journal introuvable.');
	const invoice = event ? await linkedInvoice(event) : null;
	const equipment = event || id !== undefined ? [] : (await formChoices()).equipment;
	return { item, event, invoice, equipment, today: today() };
};

export const actions = {
	save: action(async (data, { params, cookies }) => {
		const item = await equipmentOr404(params.id);
		if (item.events.find((e) => e.id === Number(params.event))?.planned) {
			const plan = parse(
				{
					date,
					kind: z.enum(['REPAIR', 'MAINTENANCE', 'CHECK', 'OTHER']),
					label: required,
					notes: text
				},
				data
			);
			await saveEvent(
				item.id,
				{ ...plan, costCents: null, purchaseId: null, transactionId: null },
				Number(params.event)
			);
			redirectWith(cookies, cameFrom(data, `/inventaire/${item.id}`), 'Maintenance modifiée.');
		}
		const { cost, ...input } = parse(
			{
				date: pastDate,
				kind: z.enum(['REPAIR', 'MAINTENANCE', 'CHECK', 'DISPOSAL', 'OTHER']),
				label: required,
				cost: optionalHundredths,
				notes: text
			},
			data
		);
		const entry = { ...input, ...readLink(data), costCents: cost || null };
		if (eventId(params.event) === undefined) {
			const created = await addEvents(data.getAll('equipment').map(Number), entry);
			const count = created.length;
			if (count === 1 && data.get('next') === 'search') {
				redirectWith(
					cookies,
					`/inventaire/factures?pour=journal-${created[0]}`,
					'Journal mis à jour.'
				);
			}
			const done = cameFrom(data, `/inventaire/${params.id}`);
			if (count > 1 && entry.costCents) {
				redirectWith(
					cookies,
					withOrigin(
						`/inventaire/${data.getAll('equipment')[0]}/journal/${created[0]}/repartition`,
						done
					),
					`Journal mis à jour sur ${count} matériels, coût partagé à parts égales : ajustez la répartition si besoin.`
				);
			}
			redirectWith(
				cookies,
				done,
				count > 1 ? `Journal mis à jour sur ${count} matériels.` : 'Journal mis à jour.'
			);
		}
		const saved = await saveEvent(Number(params.id), entry, eventId(params.event));
		if (data.get('next') === 'search') {
			redirectWith(cookies, `/inventaire/factures?pour=journal-${saved}`, 'Journal mis à jour.');
		}
		redirectWith(cookies, `/inventaire/${params.id}`, 'Journal mis à jour.');
	}),
	delete: action(async (data, { params, cookies }) => {
		await removeEvent(Number(params.id), Number(params.event));
		redirectWith(
			cookies,
			cameFrom(data, `/inventaire/${params.id}`),
			'Ligne du journal supprimée.'
		);
	})
};
