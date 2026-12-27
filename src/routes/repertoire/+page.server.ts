import { isIsoDate, today } from '#lib/domain/dates';
import { isDirectoryView } from '#lib/domain/directory';
import { describeCriteria } from '#lib/domain/mail-audience';
import { paginate } from '#lib/domain/pages';
import { readFilter } from '#lib/server/audience-form';
import { changedBy, seenBy } from '#lib/server/directory-page';
import { findTwins } from '#lib/server/services/contact-links';
import { listDirectory } from '#lib/server/services/directory-list';
import { audienceChoices } from '#lib/server/services/mail-audience';
import { lastMemberImport } from '#lib/server/services/members';

export const load = async ({ url, locals }) => {
	const scope = seenBy(locals.user);
	const change = changedBy(locals.user);
	const asOf = url.searchParams.get('au') ?? '';
	const view = url.searchParams.get('vue');
	const { rows: read, added, unreadable } = readFilter(url.searchParams);
	// The criteria tell memberships and purchases: they are for whoever may read the register
	const criteria = scope.people ? read : [];
	const filter = {
		view: isDirectoryView(view) ? view : null,
		q: url.searchParams.get('q') ?? '',
		date: isIsoDate(asOf) ? asOf : today(),
		household: (scope.people && Number(url.searchParams.get('foyer'))) || null
	};
	const [{ rows, total, views }, choices, lastImport, twins] = await Promise.all([
		listDirectory(
			{ ...filter, criteria: criteria.filter((c) => !c.problem).map((c) => c.criterion) },
			scope
		),
		scope.people ? audienceChoices(filter.date) : null,
		scope.people ? lastMemberImport() : null,
		change.people && change.partners ? findTwins() : null
	]);
	const groupNames = Object.fromEntries(choices?.groups.map((g) => [g.id, g.name]) ?? []);
	const { items, ...pages } = paginate(rows, Number(url.searchParams.get('page')));
	return {
		filter,
		scope,
		choices,
		criteria: criteria.map((c) => ({
			...c,
			summary: c.problem ?? describeCriteria([c.criterion], choices!.current, groupNames)
		})),
		added: scope.people ? added : null,
		unreadable: scope.people && unreadable,
		total,
		views,
		pages,
		twins: twins ? twins.sure.length + twins.doubtful.length : 0,
		lastImport: lastImport?.importedAt.toISOString().slice(0, 10) ?? null,
		rows: items.map((row) => ({
			key: row.key,
			href: row.href,
			name: row.name,
			roles: row.roles,
			structure: row.structure,
			benefactor: row.benefactor,
			member: row.member,
			address: row.address,
			shared: row.shared,
			phone: row.phone,
			city: row.city,
			mail: row.mail && {
				status: row.mail.status,
				quality: row.mail.quality,
				held: Boolean(row.mail.heldAt)
			}
		}))
	};
};
