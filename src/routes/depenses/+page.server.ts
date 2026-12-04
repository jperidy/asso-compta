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
		purchases: await listPurchases({ from: year?.startDate, to: year?.endDate, unpaid })
	};
};
