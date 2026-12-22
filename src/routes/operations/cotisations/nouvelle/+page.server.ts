import { today } from '#lib/domain/dates';
import { redirectWith } from '#lib/server/flash';
import { action, date, optionalId, parse, pastDate, paymentMethod, text } from '#lib/server/forms';
import { positiveAmount } from '#lib/server/operation-form';
import { resolveContact } from '#lib/server/purchase-form';
import { listContacts } from '#lib/server/services/directory';
import { recordMembership } from '#lib/server/services/memberships';
import { BusinessError } from '#lib/server/errors';
import { seriesAddress, seriesDefaults } from '#lib/server/series';

export const load = async ({ url }) => {
	const year = Number(today().slice(0, 4));
	return {
		contacts: await listContacts(),
		today: today(),
		series: seriesDefaults(url, today()),
		defaults: { start: `${year}-01-01`, end: `${year}-12-31` }
	};
};

export const actions = {
	default: action(async (data, { cookies }) => {
		const input = parse(
			{
				contactId: optionalId,
				newContact: text,
				periodStart: date,
				periodEnd: date,
				paymentDate: pastDate,
				amount: positiveAmount,
				method: paymentMethod
			},
			data
		);
		const contactId = await resolveContact(input.contactId, input.newContact, 'CLIENT', data);
		if (!contactId) throw new BusinessError('Choisissez l’adhérent.');
		await recordMembership({
			contactId,
			periodStart: input.periodStart,
			periodEnd: input.periodEnd,
			date: input.paymentDate,
			amountCents: input.amount,
			method: input.method
		});
		if (data.get('again')) {
			redirectWith(
				cookies,
				seriesAddress('/operations/cotisations/nouvelle', input.paymentDate, input.method),
				'Cotisation enregistrée. Vous pouvez en saisir une autre.'
			);
		}
		redirectWith(cookies, '/operations/cotisations', 'Cotisation enregistrée.');
	})
};
