import { z } from 'zod';
import {
	action,
	hundredths,
	id,
	parse,
	pastDate,
	paymentMethod,
	required
} from '#lib/server/forms';
import { matchesText } from '#lib/domain/search';
import { listCategories } from '#lib/server/services/directory';
import * as operations from '#lib/server/services/operations';

export const load = async ({ url }) => {
	const search = url.searchParams.get('q') ?? '';
	return {
		search,
		categories: await listCategories('INCOME'),
		operations: (await operations.listOperations()).filter((entry) =>
			matchesText(search, entry.label)
		)
	};
};

const positive = hundredths.refine((value) => value > 0, 'Le montant doit être positif.');
const shape = { date: pastDate, label: required, amount: positive };

export const actions = {
	income: action(async (data) => {
		const { amount, categoryId, method, ...input } = parse(
			{ ...shape, categoryId: id, method: paymentMethod },
			data
		);
		await operations.recordIncome({ ...input, method, amountCents: amount }, categoryId);
		return { done: 'Recette enregistrée.' };
	}),
	transfer: action(async (data) => {
		const { amount, direction, ...input } = parse(
			{ ...shape, direction: z.enum(['deposit', 'withdrawal']) },
			data
		);
		const record =
			direction === 'deposit' ? operations.recordCashDeposit : operations.recordCashWithdrawal;
		await record({ ...input, amountCents: amount, method: 'CASH' });
		return { done: 'Mouvement enregistré.' };
	}),
	cancel: action(async (data) => {
		const { operation } = parse({ operation: id }, data);
		await operations.cancelOperation(operation);
		return { done: 'Opération annulée.' };
	})
};
