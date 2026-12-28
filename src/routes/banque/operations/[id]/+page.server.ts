import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { groupings, plausible, rankCandidates, suggest } from '#lib/domain/bank';
import { parseHundredths } from '#lib/domain/money';
import { resolveTarget, targetChoices } from '#lib/server/bank-form';
import { BusinessError } from '#lib/server/errors';
import { redirectWith } from '#lib/server/flash';
import { listPath } from '#lib/server/operations-list';
import { action, checkbox, id, optionalId, parse, text } from '#lib/server/forms';
import * as bank from '#lib/server/services/bank';
import { activityOf } from '#lib/server/services/activity';
import { listBudgetLines } from '#lib/server/services/budget';
import { bookingOfTransaction } from '#lib/server/services/grants';
import { isAdmin } from '#lib/domain/permissions';

export const load = async ({ params, cookies, locals }) => {
	const line = await bank.getTransaction(Number(params.id) || 0);
	if (!line) error(404, 'Opération introuvable.');
	const open = !line.posted && !line.ignored && !line.matches.length;
	const booked = line.posted && !line.ignored && !line.matches.length;
	const everything =
		(open || booked) && line.account.accountCode === '512' ? await bank.candidates() : [];
	const available = everything.filter((c) => plausible(line, c));
	const holder = line.matches.find((match) => match.groupedWithId)?.groupedWithId ?? line.id;
	const history = (await activityOf('BANK', holder)).filter((item) =>
		item.action.startsWith('BANK_')
	);
	// The grants are kept by the administrators, with the closing of the year
	const grantBooking =
		line.posted && isAdmin(locals.user) ? await bookingOfTransaction(line.id) : null;
	return {
		grantBooking,
		line,
		history,
		open,
		booked,
		back: listPath(cookies),
		suggestions: suggest(line, available).slice(0, 5),
		groupings: groupings(line, available),
		choices: rankCandidates(line, everything).slice(0, 150),
		lines: await listBudgetLines(),
		usual: open ? await bank.usualTargetsFor(line.id) : [],
		...(await targetChoices())
	};
};

const lineId = (params: { id: string }) => id.parse(params.id);

export const actions = {
	budgetLine: action(async (data, { params, cookies }) => {
		const { budgetLine } = parse({ budgetLine: optionalId }, data);
		const line = await bank.setBudgetLine(lineId(params), budgetLine);
		const done = 'Poste de budget enregistré.';
		// An operation still to be booked stays open
		if (!line.posted && !line.archived) return { done };
		redirectWith(cookies, listPath(cookies), done);
	}),
	reconcile: action(async (data, { params, cookies }) => {
		await bank.reconcile(
			lineId(params),
			data.getAll('key').map((key) => text.parse(key)),
			true,
			false,
			true
		);
		redirectWith(cookies, listPath(cookies), 'Opération rapprochée.');
	}),
	classify: action(async (data, { params, cookies }) => {
		const number = lineId(params);
		const line = await bank.getTransaction(number);
		if (!line) error(404, 'Opération introuvable.');
		const { remember, pattern, separate } = parse(
			{ remember: checkbox, pattern: text, separate: checkbox },
			data
		);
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
			throw new BusinessError('Une règle ne peut retenir qu’une seule catégorie.');
		}
		// Validate the rule before booking, so that a refused rule leaves nothing half done
		if (remember && pattern.length < 3) {
			throw new BusinessError('Le texte de la règle doit compter au moins 3 caractères.');
		}
		await bank.classify(number, parts, separate);
		if (remember) {
			// The rule is only saved once the operations it would change have been seen
			const query = new URLSearchParams({
				apercu: '1',
				pattern,
				target: String(data.get('target1') ?? ''),
				code: String(data.get('code1') ?? '')
			});
			redirectWith(
				cookies,
				`/banque/regles/edition?${query}#apercu`,
				'Opération classée. Vérifiez la règle avant de l’enregistrer.'
			);
		}
		redirectWith(cookies, listPath(cookies), 'Opération classée.');
	}),
	ignore: action(async (_, { params, cookies }) => {
		await bank.ignore(lineId(params));
		redirectWith(cookies, listPath(cookies), 'Opération ignorée.');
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
