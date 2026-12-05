import { takeFlash } from '#lib/server/flash';

export const load = ({ locals, cookies }) => ({ user: locals.user, flash: takeFlash(cookies) });
