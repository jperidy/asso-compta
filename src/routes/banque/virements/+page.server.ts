import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { transferSuggestions, validateTransfers } from '#lib/server/services/bank';

export const load = async () => ({
	pairs: (await transferSuggestions()).map(({ debit, credit }) => ({
		debit: {
			id: debit.id,
			date: debit.date,
			label: debit.label,
			account: debit.account.name,
			amountCents: debit.amountCents
		},
		credit: {
			id: credit.id,
			date: credit.date,
			label: credit.label,
			account: credit.account.name
		}
	}))
});

export const actions = {
	default: action(async (data, { cookies }) => {
		const pairs = data
			.getAll('pair')
			.map((value) => String(value).split('-').map(Number))
			.filter(([debit, credit]) => debit && credit)
			.map(([debitId, creditId]) => ({ debitId: debitId!, creditId: creditId! }));
		const count = await validateTransfers(pairs);
		redirectWith(cookies, '/banque/virements', `${count} virement(s) entre vos comptes classé(s).`);
	})
};
