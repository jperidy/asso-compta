import { today, isIsoDate } from '#lib/domain/dates';
import { categoryList, type MemberCategory, type StandingState } from '#lib/domain/members';
import { availableYears, lastMemberImport, listPeople } from '#lib/server/services/members';

const states: StandingState[] = ['CURRENT', 'UPCOMING', 'EXPIRED', 'NONE'];
const pick = <T extends string>(value: string | null, allowed: T[]) =>
	allowed.find((item) => item === value) ?? '';

export const load = async ({ url }) => {
	const get = (name: string) => url.searchParams.get(name) ?? '';
	const asOf = get('au');
	const year = Number(get('annee'));
	const filter = {
		q: get('q'),
		year: Number.isInteger(year) && year > 1999 ? year : null,
		category: pick(get('categorie'), categoryList) as MemberCategory | '',
		membership: pick(get('cotisation'), states) as StandingState | '',
		licence: pick(get('licence'), states) as StandingState | '',
		date: isIsoDate(asOf) ? asOf : today(),
		household: Number(get('foyer')) || null
	};
	const [{ rows, counters, year: shownYear }, years, lastImport] = await Promise.all([
		listPeople(filter),
		availableYears(),
		lastMemberImport()
	]);
	return {
		filter,
		years: [...new Set([...years, Number(today().slice(0, 4))])].sort((a, b) => b - a),
		shownYear,
		counters,
		lastImport: lastImport?.importedAt.toISOString().slice(0, 10) ?? null,
		rows: rows.map((r) => ({
			id: r.person.id,
			name:
				r.person.kind === 'ORGANISATION'
					? r.person.organisationName
					: `${r.person.firstName} ${r.person.lastName}`.trim(),
			categories: r.categories,
			membership: r.membership,
			licence: r.licence,
			address: r.address,
			shared: !r.person.email && Boolean(r.address),
			mail: r.addressRow
				? {
						status: r.addressRow.status,
						quality: r.addressRow.quality,
						held: Boolean(r.addressRow.heldAt)
					}
				: null,
			benefactor: r.person.benefactor
		}))
	};
};
