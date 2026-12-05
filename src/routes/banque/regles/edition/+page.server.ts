import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { resolveTarget, targetChoices } from '#lib/server/bank-form';
import { BusinessError } from '#lib/server/errors';
import { redirectWith } from '#lib/server/flash';
import {
	action,
	id,
	optionalHundredths,
	optionalId,
	parse,
	required,
	text
} from '#lib/server/forms';
import * as bank from '#lib/server/services/bank';
import { listBudgetLines } from '#lib/server/services/budget';

const fields = {
	regle: optionalId,
	pattern: required,
	target: text,
	code: text,
	budgetLine: optionalId,
	minimum: optionalHundredths
};

async function readRule(data: FormData) {
	const { regle, pattern, target, code, budgetLine, minimum } = parse(fields, data);
	const nature = target ? await resolveTarget(target, code) : null;
	const input = {
		pattern,
		categoryId: nature?.categoryId ?? null,
		accountCode: nature && !nature.categoryId ? nature.accountCode : '',
		budgetLineId: budgetLine,
		minCents: minimum
	};
	return { id: regle ?? undefined, input };
}

async function preview(url: URL) {
	if (!url.searchParams.has('apercu')) return { preview: null, previewError: '' };
	const data = new FormData();
	for (const [key, value] of url.searchParams) data.set(key, value);
	try {
		const { id: ruleId, input } = await readRule(data);
		return { preview: await bank.previewRule(input, ruleId), previewError: '' };
	} catch (caught) {
		if (caught instanceof BusinessError) return { preview: null, previewError: caught.message };
		if (caught instanceof z.ZodError) {
			return { preview: null, previewError: 'Indiquez le texte à reconnaître.' };
		}
		error(500, 'Aperçu impossible.');
	}
}

export const load = async ({ url }) => {
	const [rules, lines, choices] = await Promise.all([
		bank.listRules(),
		listBudgetLines(),
		targetChoices()
	]);
	return {
		editing: rules.find((r) => r.id === Number(url.searchParams.get('regle'))),
		query: Object.fromEntries(url.searchParams),
		lines,
		...(await preview(url)),
		...choices
	};
};

export const actions = {
	apply: action(async (data, { cookies }) => {
		const { id: ruleId, input } = await readRule(data);
		const chosen = data.getAll('line').map(Number);
		const { changed, rebooked } = await bank.applyRule(input, ruleId, chosen);
		redirectWith(
			cookies,
			'/banque/regles',
			`Règle enregistrée. ${changed} opération(s) modifiée(s), dont ${rebooked} écriture(s) refaite(s).`
		);
	}),
	remove: action(async (data, { cookies }) => {
		const { rule } = parse({ rule: id }, data);
		await bank.deleteRule(rule);
		redirectWith(cookies, '/banque/regles', 'Règle supprimée.');
	})
};
