import { today } from '#lib/domain/dates';
import { redirectWith } from '#lib/server/flash';
import { action, date, parse } from '#lib/server/forms';
import { chequesInHand, recordChequeDeposit } from '#lib/server/services/operations';

export const load = async () => ({
	cheques: (await chequesInHand()).map((payment) => ({
		id: payment.id,
		date: payment.date,
		amountCents: payment.amountCents,
		reference: payment.reference,
		client: payment.salesDocument?.contact.name ?? '',
		document: payment.salesDocument?.number ?? ''
	})),
	today: today()
});

export const actions = {
	default: action(async (data, { cookies }) => {
		const { depositDate } = parse({ depositDate: date }, data);
		const paymentIds = data
			.getAll('payment')
			.map(Number)
			.filter((value) => value > 0);
		const { totalCents } = await recordChequeDeposit({ date: depositDate, paymentIds });
		redirectWith(
			cookies,
			'/caisse/cheques',
			`Remise enregistrée (${(totalCents / 100).toFixed(2).replace('.', ',')} €). Rapprochez-la de la ligne de banque.`
		);
	})
};
