import { parseCashWords } from '#lib/domain/cash-words';
import { action, id, parse, text } from '#lib/server/forms';
import {
	cashAlertDays,
	cashWordsText,
	resetCashWords,
	setCashAlertDays,
	setCashWords
} from '#lib/server/organization';

export const load = async () => ({
	words: parseCashWords(await cashWordsText()).join('\n'),
	days: await cashAlertDays()
});

export const actions = {
	save: action(async (data) => {
		const { words } = { words: text.parse(data.get('words') ?? '') };
		await setCashWords(words);
		return { done: 'Mots enregistrés.' };
	}),
	alert: action(async (data) => {
		await setCashAlertDays(parse({ days: id }, data).days);
		return { done: 'Délai enregistré.' };
	}),
	reset: action(async () => {
		await resetCashWords();
		return { done: 'Liste d’origine rétablie.' };
	})
};
