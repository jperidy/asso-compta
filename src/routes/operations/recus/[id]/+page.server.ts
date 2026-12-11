import { error } from '@sveltejs/kit';
import { today } from '#lib/domain/dates';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, date, files, parse, required } from '#lib/server/forms';
import { attach } from '#lib/server/services/attachments';
import { giftOr404, saveReceipt } from '#lib/server/services/donations';

export const load = async ({ params }) => {
	const gift = await giftOr404(Number(params.id));
	if (!gift) error(404, 'Don introuvable.');
	return { gift, today: today() };
};

export const actions = {
	default: action(async (data, { params, cookies }) => {
		const input = parse({ number: required, issuedOn: date }, data);
		const receipt = await saveReceipt(Number(params.id), input);
		let rejected = false;
		for (const file of files(data)) {
			await attach({ receiptId: receipt.id }, file).catch(() => (rejected = true));
		}
		redirectWith(
			cookies,
			cameFrom(data, '/operations/recus'),
			rejected
				? 'Reçu enregistré, mais un fichier a été refusé (PDF ou image, 10 Mo).'
				: 'Reçu enregistré.'
		);
	})
};
