import { archiveKinds } from '#lib/domain/archives';
import { paginate } from '#lib/domain/pages';
import { archiveSummary, archiveYears, searchArchives } from '#lib/server/services/archives';

export const load = async ({ url }) => {
	const q = url.searchParams.get('q') ?? '';
	const kind = url.searchParams.get('nature') ?? '';
	const year = url.searchParams.get('annee') ?? '';
	const rows = await searchArchives({ q, kind, year });
	return {
		q,
		kind,
		year,
		years: await archiveYears(),
		summary: await archiveSummary(),
		kinds: Object.entries(archiveKinds),
		pages: paginate(rows, Number(url.searchParams.get('page'))),
		totalCents: rows.reduce((sum, r) => sum + r.amountCents, 0)
	};
};
