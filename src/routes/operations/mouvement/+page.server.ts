import { z } from 'zod';
import { redirectWith } from '#lib/server/flash';
import { action, id, parse, pastDate, required } from '#lib/server/forms';
import { positiveAmount } from '#lib/server/operation-form';
import {
	cashBook,
	cashTransferSuggestions,
	clearIdentification,
	identifiedHistory,
	refusedProposals,
	refuseCashProposal
} from '#lib/server/services/cash';
import {
	bookHistoryCash,
	countBookableHistory,
	validateCashTransfers
} from '#lib/server/services/bank';
import { recordCashDeposit, recordCashWithdrawal } from '#lib/server/services/operations';

export const load = async () => {
	const [book, suggestions, history, refused, bookable] = await Promise.all([
		cashBook(),
		cashTransferSuggestions(),
		identifiedHistory(),
		refusedProposals(),
		countBookableHistory()
	]);
	return {
		suggestions,
		history,
		refused,
		bookable,
		movements: book.movements.filter((m) => m.kind === 'deposit' || m.kind === 'withdrawal')
	};
};

export const actions = {
	validate: action(async (data) => {
		const { line } = parse({ line: id }, data);
		await validateCashTransfers([line]);
		return { done: 'Opération enregistrée comme mouvement de caisse.' };
	}),
	bookHistory: action(async () => {
		const count = await bookHistoryCash();
		return { done: `${count} opération(s) d’historique comptabilisée(s) en caisse.` };
	}),
	refuse: action(async (data) => {
		const { line } = parse({ line: id }, data);
		await refuseCashProposal(line);
		return { done: 'Proposition refusée : elle ne sera plus proposée.' };
	}),
	propose: action(async (data) => {
		const { line } = parse({ line: id }, data);
		await refuseCashProposal(line, false);
		return { done: 'Opération à nouveau proposée.' };
	}),
	clear: action(async (data) => {
		const { line } = parse({ line: id }, data);
		await clearIdentification(line);
		return { done: 'Identification retirée.' };
	}),
	validateAll: action(async () => {
		const count = await validateCashTransfers();
		return { done: `${count} opération(s) enregistrée(s) comme mouvements de caisse.` };
	}),
	save: action(async (data, { cookies }) => {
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
		redirectWith(cookies, '/caisse', 'Mouvement enregistré.');
	})
};
