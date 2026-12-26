import { today, isIsoDate } from '#lib/domain/dates';
import { describeCriteria } from '#lib/domain/mail-audience';
import { readFilter } from '#lib/server/audience-form';
import { audienceChoices } from '#lib/server/services/mail-audience';
import {
	displayName,
	isQuickFilter,
	lastMemberImport,
	listPeople
} from '#lib/server/services/members';

export const load = async ({ url }) => {
	const asOf = url.searchParams.get('au') ?? '';
	const { rows: criteria, added, unreadable } = readFilter(url.searchParams);
	const quick = url.searchParams.get('vue');
	const filter = {
		quick: isQuickFilter(quick) ? quick : null,
		q: url.searchParams.get('q') ?? '',
		date: isIsoDate(asOf) ? asOf : today(),
		household: Number(url.searchParams.get('foyer')) || null
	};
	const [{ rows, total, counters }, choices, lastImport] = await Promise.all([
		listPeople({
			...filter,
			criteria: criteria.filter((c) => !c.problem).map((c) => c.criterion)
		}),
		audienceChoices(filter.date),
		lastMemberImport()
	]);
	const groupNames = Object.fromEntries(choices.groups.map((g) => [g.id, g.name]));
	return {
		filter,
		choices,
		criteria: criteria.map((c) => ({
			...c,
			summary: c.problem ?? describeCriteria([c.criterion], choices.current, groupNames)
		})),
		added,
		unreadable,
		total,
		counters,
		lastImport: lastImport?.importedAt.toISOString().slice(0, 10) ?? null,
		rows: rows.map((r) => ({
			id: r.person.id,
			name: displayName(r.person),
			structure: r.facts.structure,
			membershipTypes: r.membershipTypes,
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
