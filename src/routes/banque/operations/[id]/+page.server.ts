import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { plausible, suggest } from '#lib/domain/bank';
import { parseHundredths } from '#lib/domain/money';
import { resolveTarget, targetChoices } from '#lib/server/bank-form';
import { BusinessError } from '#lib/server/errors';
import { action, checkbox, id, optionalId, parse, text } from '#lib/server/forms';
import * as bank from '#lib/server/services/bank';
import { listBudgetLines } from '#lib/server/services/budget';

export const load = async ({ params }) => {
	const line = await bank.getTransaction(Number(params.id) || 0);
	if (!line) error(404, 'Opération introuvable.');
	const open = !line.posted && !line.ignored && !line.matches.length;
	const available =
		open && line.account.accountCode === '512'
			? (await bank.candidates()).filter((c) => plausible(line, c))
			: [];
	return {
		line,
		open,
		suggestions: suggest(line, available).slice(0, 5),
		available: available.sort((a, b) => b.date.localeCompare(a.date)),
		lines: await listBudgetLines(),
		...(await targetChoices())
	};
};

const lineId = (params: { id: string }) => id.parse(params.id);

export const actions = {
	budgetLine: action(async (data, { params }) => {
		const { budgetLine } = parse({ budgetLine: optionalId }, data);
		await bank.setBudgetLine(lineId(params), budgetLine);
		return { done: 'Poste de budget enregistré.' };
	}),
	reconcile: action(async (data, { params }) => {
		await bank.reconcile(
			lineId(params),
			data.getAll('key').map((key) => text.parse(key))
		);
		return { done: 'Opération rapprochée.' };
	}),
	classify: action(async (data, { params }) => {
		const number = lineId(params);
		const line = await bank.getTransaction(number);
		if (!line) error(404, 'Opération introuvable.');
		const { remember, pattern } = parse({ remember: checkbox, pattern: text }, data);
		const parts = [];
		for (const index of ['1', '2', '3']) {
			const { target, code, amount } = parse(
				{ target: text, code: text, amount: text },
				pick(data, index)
			);
			if (!target && !amount) continue;
			const cents = amount ? parseHundredths(amount) : Math.abs(line.amountCents);
			if (cents === null) throw new BusinessError('Indiquez un montant, par exemple 12,50.');
			parts.push({ ...(await resolveTarget(target, code)), amountCents: cents });
		}
		if (remember && parts.length !== 1) {
			throw new BusinessError('Une règle ne peut retenir qu’une seule nature.');
		}
		// Validate the rule before booking, so that a refused rule leaves nothing half done
		if (remember && pattern.length < 3) {
			throw new BusinessError('Le texte de la règle doit compter au moins 3 caractères.');
		}
		await bank.classify(number, parts);
		if (remember) {
			const [{ categoryId, accountCode }] = parts as [(typeof parts)[number]];
			await bank.saveRule({
				pattern,
				categoryId,
				accountCode: categoryId ? '' : accountCode
			});
		}
		return { done: 'Opération classée.' };
	}),
	ignore: action(async (_, { params }) => {
		await bank.ignore(lineId(params));
		return { done: 'Opération ignorée.' };
	}),
	undo: action(async (_, { params }) => {
		await bank.undo(lineId(params));
		return { done: 'Traitement annulé : l’opération est de nouveau à traiter.' };
	})
};

function pick(data: FormData, index: string) {
	const result = new FormData();
	for (const name of ['target', 'code', 'amount']) {
		result.set(name, z.string().parse(data.get(`${name}${index}`) ?? ''));
	}
	return result;
}
