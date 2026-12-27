import { error, json } from '@sveltejs/kit';
import { levelForPath } from '#lib/domain/permissions';
import { findContacts } from '#lib/server/services/mail-lists';

/** Only for whoever may fill a list: reading the messages does not open the whole directory */
export const GET = async ({ url, locals }) => {
	if (levelForPath(locals.user?.access, url.pathname) !== 'write') error(403);
	return json(await findContacts(url.searchParams.get('q') ?? ''));
};
