import { error } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, id, parse } from '#lib/server/forms';
import { adminOnly } from '#lib/server/grant-form';
import { getTransaction } from '#lib/server/services/bank';
import { bookingOfTransaction, linkBooking, listGrants } from '#lib/server/services/grants';

async function bookingOr404(transaction: string) {
	const booking = await bookingOfTransaction(Number(transaction) || 0);
	if (!booking) error(404, 'Cette opération n’est pas enregistrée au compte 131.');
	return booking;
}

export const load = async ({ params, locals }) => {
	adminOnly(locals.user);
	const booking = await bookingOr404(params.id);
	const line = (await getTransaction(Number(params.id)))!;
	const grants = (await listGrants()).map(({ id, label, amountCents, receipts }) => ({
		id,
		label,
		amountCents,
		receivedCents: receipts.reduce((sum, row) => sum + row.amountCents, 0)
	}));
	const fits = (grant: (typeof grants)[number]) =>
		Number(grant.amountCents - grant.receivedCents === line.amountCents);
	return {
		entry: booking.id,
		line: { id: line.id, date: line.date, label: line.label, amountCents: line.amountCents },
		grants: grants.sort((a, b) => fits(b) - fits(a))
	};
};

export const actions = {
	default: action(async (data, { params, cookies, locals }) => {
		adminOnly(locals.user);
		const booking = await bookingOr404(params.id);
		await linkBooking(parse({ grant: id }, data).grant, booking.id);
		redirectWith(
			cookies,
			cameFrom(data, `/banque/operations/${params.id}`),
			'Versement rattaché à la subvention.'
		);
	})
};
