import { isAdmin } from '#lib/domain/permissions';
import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { action, parse } from '#lib/server/forms';
import { deletePastYear, listPastYears } from '#lib/server/services/past-accounts';

export const load = async ({ locals }) => ({
	admin: isAdmin(locals.user),
	years: await listPastYears()
});

export const actions = {
	delete: action(async (data, { locals }) => {
		if (!isAdmin(locals.user)) error(403, 'Réservé aux administrateurs.');
		await deletePastYear(parse({ year: z.coerce.number().int() }, data).year);
		return { done: 'Année retirée.' };
	})
};
