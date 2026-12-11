import { today } from '#lib/domain/dates';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, date, hundredths, parse, required } from '#lib/server/forms';
import { addGrant } from '#lib/server/services/grants';
import { z } from 'zod';

export const load = () => ({ today: today() });

export const actions = {
	default: action(async (data, { cookies }) => {
		const { amountCents, ...input } = parse(
			{
				label: required,
				amountCents: hundredths,
				startDate: date,
				years: z.coerce.number('Indiquez une durée.').int()
			},
			data
		);
		await addGrant({ ...input, amountCents });
		redirectWith(cookies, cameFrom(data, '/exports/subventions'), 'Subvention ajoutée.');
	})
};
