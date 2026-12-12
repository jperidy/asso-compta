import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { action, parse } from '#lib/server/forms';
import { deletePastYear, listPastYears } from '#lib/server/services/past-accounts';

export const load = async ({ locals }) => ({
	admin: locals.user?.role === 'ADMIN',
	years: await listPastYears()
});

export const actions = {
	delete: action(async (data, { locals }) => {
		if (locals.user?.role !== 'ADMIN') error(403, 'Réservé aux administrateurs.');
		await deletePastYear(parse({ year: z.coerce.number().int() }, data).year);
		return { done: 'Année retirée.' };
	})
};
