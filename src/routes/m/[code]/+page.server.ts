import { error, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { levelForPath } from '#lib/domain/permissions';
import { redirectWith } from '#lib/server/flash';
import { action, parse, text } from '#lib/server/forms';
import { BusinessError } from '#lib/server/errors';
import { disabledModules } from '#lib/server/organization';
import { publicEquipment, reportProblem } from '#lib/server/services/inventory';
import { allowed } from '#lib/server/throttle';

async function find(code: string) {
	if ((await disabledModules()).includes('inventaire')) error(404, 'Page introuvable.');
	const item = await publicEquipment(code);
	if (!item) error(404, 'Ce code n’est rattaché à aucun matériel.');
	return item;
}

export const load = async ({ params, locals }) => {
	const item = await find(params.code);
	// Someone who can open the sheet goes to it: the page below is for everyone else
	if (locals.user && levelForPath(locals.user.access, '/inventaire') !== 'none') {
		redirect(303, `/inventaire/${item.id}`);
	}
	return { item };
};

export const actions = {
	default: action(async (data, { params, cookies, getClientAddress }) => {
		const item = await find(params.code);
		const input = parse(
			{
				description: z.string().trim().min(3, 'Décrivez le problème en quelques mots.').max(1000),
				author: z.string().trim().max(100).default(''),
				website: text
			},
			data
		);
		// A field no person sees: only a program fills it in
		if (input.website) redirectWith(cookies, `/m/${params.code}`, 'Merci, c’est transmis.');
		if (!allowed(`report:${getClientAddress()}`, 5, 10 * 60_000)) {
			throw new BusinessError(
				'Trop de signalements en peu de temps : réessayez dans quelques minutes.'
			);
		}
		await reportProblem(item.id, input.description, input.author);
		redirectWith(cookies, `/m/${params.code}`, 'Merci, l’équipe est prévenue.');
	})
};
