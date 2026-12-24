import { error } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action, id, parse } from '#lib/server/forms';
import { BusinessError } from '#lib/server/errors';
import {
	displayName,
	getPerson,
	leaveHousehold,
	removeManualTitle,
	setBenefactor
} from '#lib/server/services/members';

export const load = async ({ params }) => {
	const found = await getPerson(Number(params.id)).catch((e) => {
		if (e instanceof BusinessError) error(404, e.message);
		throw e;
	});
	return {
		...found,
		name: displayName(found.person),
		person: {
			...found.person,
			household: found.person.household && {
				...found.person.household,
				persons: found.person.household.persons.map((p) => ({
					id: p.id,
					name: displayName({ kind: 'INDIVIDUAL', ...p })
				}))
			}
		}
	};
};

export const actions = {
	benefactor: action(async (data, { cookies, params }) => {
		const on = data.get('on') === '1';
		await setBenefactor(Number(params.id), on);
		redirectWith(cookies, `/adherents/${params.id}`, on ? 'Marque posée.' : 'Marque retirée.');
	}),
	removeTitle: action(async (data, { cookies, params }) => {
		await removeManualTitle(parse({ titleId: id }, data).titleId);
		redirectWith(cookies, `/adherents/${params.id}`, 'Titre supprimé.');
	}),
	leave: action(async (_data, { cookies, params }) => {
		await leaveHousehold(Number(params.id));
		redirectWith(cookies, `/adherents/${params.id}`, 'La personne a quitté le foyer.');
	})
};
