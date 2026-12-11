import { redirectWith } from '#lib/server/flash';
import { action, id, parse } from '#lib/server/forms';
import { listDrafts, submitDraft } from '#lib/server/services/drafts';

export const load = async () => ({ drafts: await listDrafts() });

export const actions = {
	submit: action(async (data, { cookies }) => {
		await submitDraft(parse({ draftId: id }, data).draftId);
		redirectWith(cookies, '/depenses/brouillons', 'Soumise à l’approbation.');
	})
};
