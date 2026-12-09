import { parseCashWords } from '#lib/domain/cash-words';
import { action, text } from '#lib/server/forms';
import { cashWordsText, resetCashWords, setCashWords } from '#lib/server/organization';

export const load = async () => ({ words: parseCashWords(await cashWordsText()).join('\n') });

export const actions = {
	save: action(async (data) => {
		const { words } = { words: text.parse(data.get('words') ?? '') };
		await setCashWords(words);
		return { done: 'Mots enregistrés.' };
	}),
	reset: action(async () => {
		await resetCashWords();
		return { done: 'Liste d’origine rétablie.' };
	})
};
