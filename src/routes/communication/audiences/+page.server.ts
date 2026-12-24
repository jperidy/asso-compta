import { redirectWith } from '#lib/server/flash';
import { action, id, parse } from '#lib/server/forms';
import {
	deleteAudience,
	listAudiences,
	listGroups,
	deleteGroup
} from '#lib/server/services/mail-audience';
import { displayName } from '#lib/server/services/members';

export const load = async () => ({
	audiences: (await listAudiences()).map((a) => ({
		id: a.id,
		name: a.name,
		summary: a.summary,
		count: a.count,
		predefined: a.predefined
	})),
	groups: (await listGroups()).map((g) => ({
		id: g.id,
		name: g.name,
		members: g.members.map((m) => displayName(m.person))
	}))
});

export const actions = {
	deleteAudience: action(async (data, { cookies }) => {
		await deleteAudience(parse({ id }, data).id);
		redirectWith(cookies, '/communication/audiences', 'Audience supprimée.');
	}),
	deleteGroup: action(async (data, { cookies }) => {
		await deleteGroup(parse({ id }, data).id);
		redirectWith(cookies, '/communication/audiences', 'Groupe supprimé.');
	})
};
