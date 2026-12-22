import { paginate } from '#lib/domain/pages';
import { organizationView } from '#lib/server/organization';
import { matchesText } from '#lib/domain/search';
import { listCategories } from '#lib/server/services/directory';
import { listPeriods } from '#lib/server/services/ledger';
import { countDrafts } from '#lib/server/services/drafts';
import { listPurchases } from '#lib/server/services/purchases';

export const load = async ({ url }) => {
	const years = await listPeriods();
	const selected = url.searchParams.get('exercice') ?? '';
	const year = years.find((y) => y.label === selected);
	const unpaid = url.searchParams.has('a-payer');
	const search = url.searchParams.get('q') ?? '';
	const categoryId = Number(url.searchParams.get('categorie')) || null;
	const purchases = (
		await listPurchases({ from: year?.startDate, to: year?.endDate, unpaid })
	).filter(
		(p) =>
			(!categoryId ||
				p.categoryId === categoryId ||
				p.lines.some((line) => line.categoryId === categoryId)) &&
			matchesText(
				search,
				p.number,
				p.label,
				p.supplierRef,
				p.claimantName,
				p.contact?.name,
				p.category.label,
				...p.lines.map((line) => line.category.label)
			)
	);
	return {
		drafts: await countDrafts(),
		search,
		categoryId,
		categories: await listCategories('EXPENSE'),
		years,
		selected,
		unpaid,
		receiptsFrom: (await organizationView())?.receiptsFrom ?? '',
		pages: paginate(purchases, Number(url.searchParams.get('page')))
	};
};
