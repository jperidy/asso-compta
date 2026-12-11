import { error } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action, parse, text } from '#lib/server/forms';
import { getDraft, refuseDraft } from '#lib/server/services/drafts';

export const load = async ({ params }) => {
	const draft = await getDraft(Number(params.id));
	if (!draft || draft.status !== 'SUBMITTED') error(404, 'Cette demande n’est pas à approuver.');
	return { draft };
};

export const actions = {
	default: action(async (data, { params, cookies }) => {
		const { reason } = parse({ reason: text }, data);
		await refuseDraft(Number(params.id), reason);
		redirectWith(cookies, '/depenses/brouillons', 'Demande refusée.');
	})
};
