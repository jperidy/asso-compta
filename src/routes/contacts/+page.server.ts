import { matchesText } from '#lib/domain/search';
import { listContacts } from '#lib/server/services/directory';

export const load = async ({ url }) => {
	const search = url.searchParams.get('q') ?? '';
	const kind = url.searchParams.get('type') ?? '';
	const contacts = (await listContacts()).filter(
		(c) =>
			(!kind || c.kind === kind || c.kind === 'BOTH') &&
			matchesText(search, c.name, c.city, c.email, c.phone, c.attention)
	);
	return { contacts, search, kind };
};
