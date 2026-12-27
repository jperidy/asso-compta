import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, id, parse } from '#lib/server/forms';
import { allocatePending, cashBook, openForCash } from '#lib/server/services/cash';

export const load = async ({ params }) => {
	const { pending } = await cashBook();
	const movement = pending.find((m) => m.sourceId === Number(params.id));
	if (!movement) error(404, 'Ce mouvement n’est plus en attente.');
	const open = await openForCash();
	return {
		movement,
		sales: open.sales.map((s) => ({
			id: s.id,
			number: s.number,
			client: s.contact.name,
			totalCents: s.totalCents,
			payments: s.invoicePayments
		})),
		purchases: open.purchases.map((p) => ({
			id: p.id,
			number: p.number,
			who: p.contact?.name ?? p.claimantName,
			label: p.label,
			amountCents: p.amountCents,
			payments: p.invoicePayments
		}))
	};
};

export const actions = {
	default: action(async (data, { params, cookies }) => {
		const { type, target } = parse({ type: z.enum(['sale', 'purchase']), target: id }, data);
		await allocatePending(Number(params.id), { type, id: target });
		redirectWith(cookies, cameFrom(data, '/caisse'), 'Espèces rattachées.');
	})
};
