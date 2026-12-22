import { z } from 'zod';
import { redirectWith } from '#lib/server/flash';
import { action, id, parse, pastDate, required } from '#lib/server/forms';
import { positiveAmount } from '#lib/server/operation-form';
import { openForCash } from '#lib/server/services/cash';
import { listCategories } from '#lib/server/services/directory';
import { recordIncome, recordPendingCash } from '#lib/server/services/operations';
import { payInvoice } from '#lib/server/services/sales';

export const load = async () => ({
	categories: await listCategories('INCOME'),
	sales: (await openForCash()).sales.map((s) => ({
		id: s.id,
		number: s.number,
		client: s.contact.name,
		totalCents: s.totalCents,
		payments: s.invoicePayments
	}))
});

export const actions = {
	default: action(async (data, { cookies }) => {
		const base = parse(
			{
				date: pastDate,
				amount: positiveAmount,
				mode: z.enum(['invoice', 'income', 'pending'])
			},
			data
		);
		if (base.mode === 'invoice') {
			const { saleId } = parse({ saleId: id }, data);
			await payInvoice(saleId, {
				paymentDate: base.date,
				paymentMethod: 'CASH',
				amountCents: base.amount
			});
			redirectWith(cookies, '/caisse', 'Espèces enregistrées sur la facture.');
		}
		const { label } = parse({ label: required }, data);
		const input = { date: base.date, label, amountCents: base.amount, method: 'CASH' as const };
		if (base.mode === 'income') {
			const { categoryId } = parse({ categoryId: id }, data);
			await recordIncome(input, categoryId);
			redirectWith(cookies, '/caisse', 'Recette en espèces enregistrée.');
		}
		await recordPendingCash(input, 'in');
		redirectWith(cookies, '/caisse', 'Espèces reçues enregistrées, à rattacher.');
	})
};
