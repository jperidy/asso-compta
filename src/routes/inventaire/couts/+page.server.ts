import { fiscalStart } from '#lib/server/services/inventory';
import { costReport } from '#lib/server/services/allocations';

export const load = async ({ url }) => {
	const year = Number(url.searchParams.get('annee')) || (await fiscalStart());
	return { year, ...(await costReport(year)) };
};
