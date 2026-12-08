import { z } from 'zod';
import { redirectWith } from '#lib/server/flash';
import { action, parse, pastDate, required } from '#lib/server/forms';
import { positiveAmount } from '#lib/server/operation-form';
import { recordCashDeposit, recordCashWithdrawal } from '#lib/server/services/operations';

export const actions = {
	default: action(async (data, { cookies }) => {
		const { amount, direction, ...input } = parse(
			{
				date: pastDate,
				label: required,
				amount: positiveAmount,
				direction: z.enum(['deposit', 'withdrawal'])
			},
			data
		);
		const record = direction === 'deposit' ? recordCashDeposit : recordCashWithdrawal;
		await record({ ...input, amountCents: amount, method: 'CASH' });
		redirectWith(cookies, '/operations', 'Mouvement enregistré.');
	})
};
