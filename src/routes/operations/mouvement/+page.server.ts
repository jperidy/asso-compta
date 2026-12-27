import { z } from 'zod';
import { isNearMove } from '#lib/domain/cash-pairs';
import { redirectWith } from '#lib/server/flash';
import { formatDate } from '#lib/domain/dates';
import { formatEuros } from '#lib/domain/money';
import { BusinessError } from '#lib/server/errors';
import { action, checkbox, id, parse, pastDate, required } from '#lib/server/forms';
import { positiveAmount } from '#lib/server/operation-form';
import {
	cashBook,
	cashTransferSuggestions,
	clearIdentification,
	countSince,
	identifiedHistory,
	refusedProposals,
	refuseCashProposal,
	sameCashMoves
} from '#lib/server/services/cash';
import {
	bookHistoryCash,
	countBookableHistory,
	countDoubledHistory,
	getTransaction,
	linkCashMove,
	validateCashTransfers
} from '#lib/server/services/bank';
import { recordCashDeposit, recordCashWithdrawal } from '#lib/server/services/operations';

/** An entry dated before a count changes a balance that was proved: the person must know */
async function countNote(date: string) {
	const count = await countSince(date);
	return count
		? ` Attention : la caisse a été comptée le ${formatDate(count.date)}, après ce mouvement. Si ce comptage en tenait déjà compte, annulez-le et refaites-le.`
		: '';
}

const dateOf = async (line: number) => (await getTransaction(line))!.date;

export const load = async ({ url }) => {
	const asked = Number(url.searchParams.get('operation')) || 0;
	const [book, suggestions, history, refused, bookable, doubledHistory] = await Promise.all([
		cashBook(),
		cashTransferSuggestions(asked ? [asked] : []),
		identifiedHistory(),
		refusedProposals(),
		countBookableHistory(),
		countDoubledHistory()
	]);
	return {
		suggestions: suggestions.filter((line) => !line.moves.length),
		doubled: suggestions.filter((line) => line.moves.length),
		history,
		refused,
		bookable,
		doubledHistory,
		entered: url.searchParams.get('saisi'),
		movements: book.movements.filter((m) => m.kind === 'deposit' || m.kind === 'withdrawal')
	};
};

export const actions = {
	validate: action(async (data) => {
		const { line } = parse({ line: id }, data);
		await validateCashTransfers([line]);
		return {
			done: `Opération enregistrée comme mouvement de caisse.${await countNote(await dateOf(line))}`
		};
	}),
	link: action(async (data) => {
		const { line, move } = parse({ line: id, move: id }, data);
		const note = await linkCashMove(line, move);
		return {
			done: `Opération du relevé rapprochée du mouvement saisi à la main.${note ? ` ${note}` : ''}`
		};
	}),
	separate: action(async (data) => {
		const { line } = parse({ line: id }, data);
		await validateCashTransfers([line], true);
		return {
			done: `Opération enregistrée comme un autre mouvement de caisse.${await countNote(await dateOf(line))}`
		};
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
		const { amount, direction, separate, ...input } = parse(
			{
				date: pastDate,
				label: required,
				amount: positiveAmount,
				direction: z.enum(['deposit', 'withdrawal']),
				separate: checkbox
			},
			data
		);
		const move = { date: input.date, amountCents: direction === 'deposit' ? amount : -amount };
		const [same] = separate ? [] : await sameCashMoves(move);
		if (same) {
			throw new BusinessError(
				`Ce mouvement est peut-être déjà enregistré : « ${same.label} », ${formatEuros(Math.abs(same.cents))}, le ${formatDate(same.date)}${same.sourceType === 'BANK' ? ' (repris du relevé)' : ''}. Si c’est le même, n’enregistrez rien. Si c’en est un autre, cochez la case puis enregistrez.`,
				'separate'
			);
		}
		const record = direction === 'deposit' ? recordCashDeposit : recordCashWithdrawal;
		const operation = await record({ ...input, amountCents: amount, method: 'CASH' });
		const waiting = (await cashTransferSuggestions()).some((line) =>
			line.moves.some((m) => isNearMove(m, move))
		);
		if (waiting) {
			redirectWith(
				cookies,
				`/operations/mouvement?saisi=${operation}`,
				'Mouvement enregistré. Le relevé contient déjà une opération du même montant, à 1 € près : rapprochez-les ci-dessous.'
			);
		}
		redirectWith(cookies, '/caisse', `Mouvement enregistré.${await countNote(input.date)}`);
	})
};
