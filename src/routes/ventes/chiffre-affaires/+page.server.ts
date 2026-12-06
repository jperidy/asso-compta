import { groupRevenue, monthlyByType } from '#lib/domain/revenue';
import { listPeriods } from '#lib/server/services/ledger';
import { receivedByMethod, revenueRows } from '#lib/server/services/revenue';

export const load = async ({ url }) => {
	const years = await listPeriods();
	const selected = url.searchParams.get('exercice') ?? years[0]?.label ?? '';
	const year = years.find((item) => item.label === selected);
	const rows = await revenueRows(year?.startDate, year?.endDate);
	const matrix = monthlyByType(rows);
	return {
		years,
		selected,
		totalCents: rows.reduce((sum, row) => sum + row.amountCents, 0),
		byType: groupRevenue(rows, (row) => row.productType),
		byAccount: groupRevenue(rows, (row) => row.accountCode),
		topProducts: groupRevenue(rows, (row) => row.designation).slice(0, 15),
		months: matrix.months,
		types: matrix.types,
		monthly: matrix.months.map((month) => ({
			month,
			totalCents: matrix.monthTotals.get(month) ?? 0,
			cells: matrix.types.map((type) => matrix.cells.get(`${month}|${type}`) ?? 0)
		})),
		received: await receivedByMethod(year?.startDate, year?.endDate)
	};
};
