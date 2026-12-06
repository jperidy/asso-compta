import { z } from 'zod';
import { BusinessError } from '#lib/server/errors';
import { action, id, parse } from '#lib/server/forms';
import { collectionChecks } from '#lib/server/services/collection-checks';
import { linkAutomatically, linkChosen, proposals } from '#lib/server/services/payment-matching';

export const load = async () => ({
	proposals: await proposals(),
	checks: await collectionChecks()
});

export const actions = {
	auto: action(async () => {
		const count = await linkAutomatically();
		return { done: `${count} opérations rapprochées de leurs encaissements.` };
	}),
	choose: action(async (data) => {
		const { line, option } = parse({ line: id, option: z.string().min(1) }, data);
		const paymentIds = option.split(',').map(Number);
		if (paymentIds.some((paymentId) => !Number.isInteger(paymentId))) {
			throw new BusinessError('Choix invalide.');
		}
		await linkChosen(line, paymentIds);
		return { done: 'Opération rapprochée.' };
	})
};
