import { z } from 'zod';
import { redirectWith } from '#lib/server/flash';
import { action, hundredths, parse, text } from '#lib/server/forms';
import { db } from '#lib/server/db';
import { error } from '@sveltejs/kit';
import { addManualTitle, displayName } from '#lib/server/services/members';
import { today } from '#lib/domain/dates';

export const load = async ({ params }) => {
	const person = await db().person.findUnique({ where: { id: Number(params.id) } });
	if (!person) error(404, 'Cette personne n’existe pas.');
	return {
		person: { id: person.id, name: displayName(person) },
		year: Number(today().slice(0, 4))
	};
};

export const actions = {
	default: action(async (data, { cookies, params }) => {
		const input = parse(
			{
				year: z.coerce.number().int(),
				nature: z.enum(['MEMBERSHIP', 'LICENCE', 'OTHER']),
				category: z.string().default(''),
				sourceTitle: text,
				purchasedAt: text,
				amount: z.string().default('0').pipe(hundredths)
			},
			data
		);
		await addManualTitle(Number(params.id), {
			year: input.year,
			nature: input.nature,
			category:
				input.category === 'ANNUAL' || input.category === 'SEASONAL' ? input.category : null,
			sourceTitle: input.sourceTitle,
			purchasedAt: input.purchasedAt,
			amountCents: input.amount
		});
		redirectWith(cookies, `/adherents/${params.id}`, 'Titre ajouté.');
	})
};
