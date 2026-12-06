import { toCsv } from '#lib/domain/csv';
import { today } from '#lib/domain/dates';
import { toDecimalString } from '#lib/domain/money';
import { listPeriods } from '#lib/server/services/ledger';
import { revenueRows } from '#lib/server/services/revenue';

export const GET = async ({ url }) => {
	const years = await listPeriods();
	const year = years.find((item) => item.label === url.searchParams.get('exercice'));
	const rows = await revenueRows(year?.startDate, year?.endDate);
	const body = toCsv(
		['Date', 'Référence', 'Libellé', 'Type de produit', 'Compte', 'Montant'],
		rows.map((row) => [
			row.date,
			row.reference,
			row.designation,
			row.productType,
			row.accountCode,
			toDecimalString(row.amountCents)
		])
	);
	return new Response(body, {
		headers: {
			'content-type': 'text/csv; charset=utf-8',
			'content-disposition': `attachment; filename="chiffre-affaires-${today()}.csv"`
		}
	});
};
