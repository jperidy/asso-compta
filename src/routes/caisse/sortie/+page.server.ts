import { z } from 'zod';
import { redirectWith } from '#lib/server/flash';
import { action, id, parse, pastDate, required } from '#lib/server/forms';
import { positiveAmount } from '#lib/server/operation-form';
import { openForCash } from '#lib/server/services/cash';
import { recordPendingCash } from '#lib/server/services/operations';
import { payPurchase } from '#lib/server/services/purchases';

export const load = async () => ({
	purchases: (await openForCash()).purchases.map((p) => ({
		id: p.id,
		number: p.number,
		who: p.contact?.name ?? p.claimantName,
		label: p.label,
		amountCents: p.amountCents,
		payments: p.invoicePayments
	}))
});

export const actions = {
	default: action(async (data, { cookies }) => {
		const base = parse(
			{ date: pastDate, amount: positiveAmount, mode: z.enum(['purchase', 'pending']) },
			data
		);
		if (base.mode === 'purchase') {
			const { purchaseId } = parse({ purchaseId: id }, data);
			await payPurchase(purchaseId, {
				paymentDate: base.date,
				paymentMethod: 'CASH',
				amountCents: base.amount
			});
			redirectWith(cookies, '/caisse', 'Espèces enregistrées sur la dépense.');
		}
		const { label } = parse({ label: required }, data);
		await recordPendingCash(
			{ date: base.date, label, amountCents: base.amount, method: 'CASH' },
			'out'
		);
		redirectWith(cookies, '/caisse', 'Espèces versées enregistrées, à rattacher.');
	})
};
