import { paginate } from '#lib/domain/pages';
import { organizationView } from '#lib/server/organization';
import { listPeriods } from '#lib/server/services/ledger';
import { listPurchases } from '#lib/server/services/purchases';

export const load = async ({ url }) => {
	const years = await listPeriods();
	const selected = url.searchParams.get('exercice') ?? '';
	const year = years.find((y) => y.label === selected);
	const unpaid = url.searchParams.has('a-payer');
	return {
		years,
		selected,
		unpaid,
		receiptsFrom: (await organizationView())?.receiptsFrom ?? '',
		pages: paginate(
			await listPurchases({ from: year?.startDate, to: year?.endDate, unpaid }),
			Number(url.searchParams.get('page'))
		)
	};
};
