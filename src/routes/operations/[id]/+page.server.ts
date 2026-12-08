import { error } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { cancelOperation, listOperations } from '#lib/server/services/operations';

export const load = async ({ params }) => {
	const entry = (await listOperations()).find(
		(e) => e.sourceId === Number(params.id) && !e.reversedBy
	);
	if (!entry) error(404, 'Opération introuvable ou déjà annulée.');
	return {
		date: entry.date,
		label: entry.label,
		amountCents: entry.lines.reduce((sum, line) => sum + line.debitCents, 0)
	};
};

export const actions = {
	default: action(async (_, { params, cookies }) => {
		await cancelOperation(Number(params.id));
		redirectWith(cookies, '/operations', 'Opération annulée.');
	})
};
