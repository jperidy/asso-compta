import { action } from '#lib/server/forms';
import { listBudgetLines } from '#lib/server/services/budget';
import { applySuggestions, listNatures, setNatureLines } from '#lib/server/services/natures';

export const load = async () => ({
	natures: await listNatures(),
	lines: await listBudgetLines()
});

export const actions = {
	save: action(async (data) => {
		const choices = new Map<string, number | null>();
		for (const [name, value] of data) {
			if (name.startsWith('nature-')) choices.set(name.slice(7), value ? Number(value) : null);
		}
		const sorted = await setNatureLines(choices);
		return { done: `Correspondances enregistrées. ${sorted} opération(s) rangée(s).` };
	}),
	suggest: action(async () => {
		const count = await applySuggestions();
		return { done: `${count} catégorie(s) remplie(s) d’après vos opérations. Relisez-les.` };
	})
};
