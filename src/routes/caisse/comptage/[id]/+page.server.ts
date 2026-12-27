import { error } from '@sveltejs/kit';
import { canSee } from '#lib/domain/permissions';
import { redirectWith } from '#lib/server/flash';
import { action, parse, text } from '#lib/server/forms';
import { cancelCount, explainCount, getCount } from '#lib/server/services/cash';

export const load = async ({ params }) => {
	const count = await getCount(Number(params.id));
	if (!count) error(404, 'Comptage introuvable.');
	return { count: { ...count, gapCents: count.countedCents - count.expectedCents } };
};

/** Someone who only has the till may not open the cash book */
const afterCount = (user: { access: string } | null) =>
	canSee(user?.access, '/caisse') ? '/caisse' : '/comptoir/journee';

export const actions = {
	explain: action(async (data, { params, cookies, locals }) => {
		const { note } = parse({ note: text }, data);
		await explainCount(Number(params.id), note);
		redirectWith(cookies, afterCount(locals.user), 'Explication enregistrée.');
	}),
	cancel: action(async (_, { params, cookies, locals }) => {
		await cancelCount(Number(params.id));
		redirectWith(cookies, afterCount(locals.user), 'Comptage annulé.');
	})
};
