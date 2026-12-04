import { resolveTarget, targetChoices } from '#lib/server/bank-form';
import { action, id, optionalId, parse, required, text } from '#lib/server/forms';
import * as bank from '#lib/server/services/bank';
import { listBudgetLines } from '#lib/server/services/budget';

export const load = async () => ({
	rules: await bank.listRules(),
	lines: await listBudgetLines(),
	...(await targetChoices())
});

export const actions = {
	save: action(async (data) => {
		const { pattern, target, code, budgetLine } = parse(
			{ pattern: required, target: text, code: text, budgetLine: optionalId },
			data
		);
		const nature = target ? await resolveTarget(target, code) : null;
		await bank.saveRule({
			pattern,
			categoryId: nature?.categoryId ?? null,
			accountCode: nature && !nature.categoryId ? nature.accountCode : '',
			budgetLineId: budgetLine
		});
		const sorted = await bank.assignBudgetLines();
		return { done: `Règle enregistrée. ${sorted} opération(s) rangée(s) par poste.` };
	}),
	remove: action(async (data) => {
		const { rule } = parse({ rule: id }, data);
		await bank.deleteRule(rule);
		return { done: 'Règle supprimée.' };
	})
};
