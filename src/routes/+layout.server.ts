import { disabledModules } from '#lib/server/organization';
import { takeFlash } from '#lib/server/flash';

export const load = async ({ locals, cookies }) => ({
	user: locals.user,
	flash: takeFlash(cookies),
	disabledModules: locals.user ? await disabledModules() : []
});
