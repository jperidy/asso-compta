import { error } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action, parse, text } from '#lib/server/forms';
import { cancelCount, explainCount, getCount } from '#lib/server/services/cash';

export const load = async ({ params }) => {
	const count = await getCount(Number(params.id));
	if (!count) error(404, 'Comptage introuvable.');
	return { count: { ...count, gapCents: count.countedCents - count.expectedCents } };
};

export const actions = {
	explain: action(async (data, { params, cookies }) => {
		const { note } = parse({ note: text }, data);
		await explainCount(Number(params.id), note);
		redirectWith(cookies, '/caisse', 'Explication enregistrée.');
	}),
	cancel: action(async (_, { params, cookies }) => {
		await cancelCount(Number(params.id));
		redirectWith(cookies, '/caisse', 'Comptage annulé.');
	})
};
