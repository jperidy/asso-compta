import { redirectWith } from '#lib/server/flash';
import {
	action,
	cameFrom,
	hundredths,
	id,
	parse,
	pastDate,
	paymentMethod,
	text
} from '#lib/server/forms';
import { activePurchase } from '#lib/server/purchase-page';
import { payPurchase, unpayPurchase } from '#lib/server/services/purchases';

export const load = async ({ params }) => ({ purchase: await activePurchase(params.id) });

export const actions = {
	pay: action(async (data, { params, cookies }) => {
		await payPurchase(
			Number(params.id),
			(({ amount, ...payment }) => ({ ...payment, amountCents: amount }))(
				parse(
					{ paymentDate: pastDate, paymentMethod, paymentReference: text, amount: hundredths },
					data
				)
			)
		);
		redirectWith(cookies, cameFrom(data, `/depenses/${params.id}`), 'Paiement enregistré.');
	}),
	unpay: action(async (data, { params, cookies }) => {
		const { payment } = parse({ payment: id }, data);
		await unpayPurchase(Number(params.id), payment);
		redirectWith(cookies, cameFrom(data, `/depenses/${params.id}`), 'Paiement annulé.');
	})
};
