import { today } from '#lib/domain/dates';
import {
	allMemberships,
	currentInRegister,
	currentMembers,
	membershipSources
} from '#lib/server/services/memberships';

export const load = async ({ url }) => {
	const year = Number(url.searchParams.get('annee')) || Number(today().slice(0, 4));
	const q = url.searchParams.get('q') ?? '';
	const type = url.searchParams.get('type') ?? '';
	const source = membershipSources.find((s) => s === url.searchParams.get('origine'));
	const [{ rows: memberships, types }, members, inRegister] = await Promise.all([
		allMemberships(year, { q, type, source }),
		currentMembers(today()),
		currentInRegister(today())
	]);
	return {
		year,
		q,
		type,
		source: source ?? '',
		// A type chosen for another year stays in the list, or the filter would act unseen
		types: type && !types.includes(type) ? [...types, type] : types,
		memberships,
		totalCents: memberships.reduce((sum, m) => sum + m.amountCents, 0),
		members: members.map(({ id, name }) => ({ id, name })),
		inRegister
	};
};
