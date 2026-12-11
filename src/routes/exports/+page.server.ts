import { incomeStatement } from '#lib/domain/reports';
import { ledgerRows } from '#lib/server/exports/accounting';
import { exportFreshness } from '#lib/server/services/export-log';
import { listFiscalYears } from '#lib/server/services/ledger';

export const load = async ({ url }) => {
	const years = await listFiscalYears();
	const year = years.find((y) => String(y.id) === url.searchParams.get('exercice')) ?? years[0];
	const rows = year ? await ledgerRows(year.id) : [];
	return {
		years,
		year,
		statement: incomeStatement(rows),
		entries: rows.slice(-100).reverse(),
		freshness: year ? await exportFreshness(year.id) : null
	};
};
