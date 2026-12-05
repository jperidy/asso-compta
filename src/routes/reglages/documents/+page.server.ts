import { today } from '#lib/domain/dates';
import { action } from '#lib/server/forms';
import { organizationView } from '#lib/server/organization';
import { saveDocuments, saveNumbering, saveReceipts } from '#lib/server/organization-form';

export const load = async () => ({
	organization: await organizationView(),
	year: today().slice(0, 4)
});

export const actions = {
	documents: action(async (data) => {
		await saveDocuments(data);
		return { done: 'Réglages enregistrés.' };
	}),
	receipts: action(async (data) => {
		await saveReceipts(data);
		return { done: 'Réglages enregistrés.' };
	}),
	numbering: action(async (data) => {
		await saveNumbering(data);
		return { done: 'Numérotation enregistrée.' };
	})
};
