import { matchesText } from '#lib/domain/search';
import { listPeriods } from '#lib/server/services/ledger';
import { listSales } from '#lib/server/services/sales';

export const load = async ({ url }) => {
	const kind = url.searchParams.get('type') === 'devis' ? 'QUOTE' : 'INVOICE';
	const years = await listPeriods();
	const selected = url.searchParams.get('exercice') ?? '';
	const year = years.find((y) => y.label === selected);
	const search = url.searchParams.get('q') ?? '';
	const status = url.searchParams.get('statut') ?? '';
	const sales = (await listSales(kind, { from: year?.startDate, to: year?.endDate })).filter(
		(sale) =>
			(!status || sale.status === status) &&
			matchesText(search, sale.number, sale.externalRef, sale.subject, sale.contact.name)
	);
	return {
		search,
		status,
		kind: kind as 'QUOTE' | 'INVOICE',
		years,
		selected,
		sales
	};
};
