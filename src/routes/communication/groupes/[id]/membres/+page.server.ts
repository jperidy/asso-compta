import { BusinessError } from '#lib/server/errors';
import { db } from '#lib/server/db';
import { redirectWith } from '#lib/server/flash';
import { action, id, parse, required } from '#lib/server/forms';
import {
	addToGroup,
	listGroups,
	removeFromGroup,
	saveGroup
} from '#lib/server/services/mail-audience';
import { displayName } from '#lib/server/services/members';

export const load = async ({ params, url }) => {
	const group = (await listGroups()).find((g) => g.id === Number(params.id));
	if (!group) throw new BusinessError('Ce groupe n’existe pas.');
	const q = (url.searchParams.get('q') ?? '').trim();
	const found = q
		? await db().person.findMany({
				where: {
					active: true,
					OR: [
						{ lastName: { contains: q } },
						{ firstName: { contains: q } },
						{ organisationName: { contains: q } }
					]
				},
				take: 20,
				orderBy: { lastName: 'asc' }
			})
		: [];
	const inside = new Set(group.members.map((m) => m.personId));
	return {
		group: { id: group.id, name: group.name },
		members: group.members.map((m) => ({
			id: m.personId,
			name: displayName(m.person),
			email: m.person.email
		})),
		q,
		found: found
			.filter((p) => !inside.has(p.id))
			.map((p) => ({ id: p.id, name: displayName(p), email: p.email }))
	};
};

export const actions = {
	add: action(async (data, { cookies, params }) => {
		await addToGroup(Number(params.id), [parse({ id }, data).id]);
		redirectWith(
			cookies,
			`/communication/groupes/${params.id}/membres`,
			'Personne ajoutée au groupe.'
		);
	}),
	remove: action(async (data, { cookies, params }) => {
		await removeFromGroup(Number(params.id), parse({ id }, data).id);
		redirectWith(
			cookies,
			`/communication/groupes/${params.id}/membres`,
			'Personne retirée du groupe.'
		);
	}),
	rename: action(async (data, { cookies, params }) => {
		await saveGroup(parse({ name: required }, data).name, Number(params.id));
		redirectWith(cookies, `/communication/groupes/${params.id}/membres`, 'Groupe renommé.');
	})
};
