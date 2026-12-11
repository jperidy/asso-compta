import { today } from '#lib/domain/dates';
import { currentMembers, listMemberships } from '#lib/server/services/memberships';

export const load = async ({ url }) => {
	const year = Number(url.searchParams.get('annee')) || Number(today().slice(0, 4));
	return {
		year,
		memberships: await listMemberships(year),
		members: await currentMembers(today())
	};
};
