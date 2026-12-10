import { axisLabel, axisReport } from '#lib/server/services/axis';
import { listFiscalYears } from '#lib/server/services/ledger';

export const load = async ({ url }) => {
	const years = await listFiscalYears();
	const year = years.find((y) => String(y.id) === url.searchParams.get('exercice')) ?? years[0];
	return {
		years,
		year,
		label: await axisLabel(),
		rows: year ? await axisReport(year.startDate, year.endDate) : []
	};
};
