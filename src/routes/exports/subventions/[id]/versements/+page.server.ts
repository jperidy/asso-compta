import { action, id, parse } from '#lib/server/forms';
import { adminOnly, grantOr404 } from '#lib/server/grant-form';
import { freeBookings, linkBooking, unlinkBooking } from '#lib/server/services/grants';

export const load = async ({ params, locals }) => {
	adminOnly(locals.user);
	return { grant: await grantOr404(params.id), bookings: await freeBookings() };
};

export const actions = {
	link: action(async (data, { params, locals }) => {
		adminOnly(locals.user);
		await linkBooking(Number(params.id), parse({ entry: id }, data).entry);
		return { done: 'Versement rattaché à la subvention.' };
	}),
	unlink: action(async (data, { params, locals }) => {
		adminOnly(locals.user);
		await unlinkBooking(Number(params.id), parse({ entry: id }, data).entry);
		return { done: 'Versement détaché.' };
	})
};
