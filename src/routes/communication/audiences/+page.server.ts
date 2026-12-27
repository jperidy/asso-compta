import { redirectWith } from '#lib/server/flash';
import { action, id, parse } from '#lib/server/forms';
import { deleteAudience, listAudiences } from '#lib/server/services/mail-audience';

export const load = async () => ({
	audiences: (await listAudiences()).map((a) => ({
		id: a.id,
		name: a.name,
		summary: a.summary,
		count: a.count
	}))
});

export const actions = {
	deleteAudience: action(async (data, { cookies }) => {
		await deleteAudience(parse({ id }, data).id);
		redirectWith(cookies, '/communication/audiences', 'Audience supprimée.');
	})
};
