import { error } from '@sveltejs/kit';
import { today } from '#lib/domain/dates';
import { receiptNatures, receiptModes } from '#lib/domain/donations';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, date, parse, required, text } from '#lib/server/forms';
import { generateReceipt, giftOr404 } from '#lib/server/services/donations';
import { z } from 'zod';

export const load = async ({ params }) => {
	const gift = await giftOr404(Number(params.id));
	if (!gift) error(404, 'Don introuvable.');
	return { gift, today: today() };
};

export const actions = {
	default: action(async (data, { params, cookies }) => {
		const input = parse(
			{
				donorName: required,
				donorAddress: text,
				donorZipCode: text,
				donorCity: text,
				nature: z.enum(Object.keys(receiptNatures) as [keyof typeof receiptNatures]),
				paymentMode: z
					.enum(Object.keys(receiptModes) as [keyof typeof receiptModes])
					.catch('TRANSFER'),
				issuedOn: date
			},
			data
		);
		await generateReceipt(Number(params.id), input);
		redirectWith(cookies, cameFrom(data, '/operations/recus'), 'Reçu généré.');
	})
};
