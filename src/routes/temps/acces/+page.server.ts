import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { action, id, parse } from '#lib/server/forms';
import { accounts, setTimeAccess } from '#lib/server/services/worktime';

const adminOnly = (role?: string) => {
	if (role !== 'ADMIN') error(403, 'Réservé aux administrateurs.');
};

export const load = async ({ locals }) => {
	adminOnly(locals.user?.role);
	return { accounts: await accounts() };
};

export const actions = {
	default: action(async (data, { locals }) => {
		adminOnly(locals.user?.role);
		const input = parse({ user: id, timeAccess: z.enum(['', 'BOARD', 'DIRECTOR']) }, data);
		await setTimeAccess(input.user, input.timeAccess);
		return { done: 'Accès mis à jour.' };
	})
};
