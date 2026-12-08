import { toCsv } from '#lib/domain/csv';
import { toDecimalString } from '#lib/domain/money';
import { assetSchedule, fiscalStart } from '#lib/server/services/inventory';

export const GET = async ({ url }) => {
	const year = Number(url.searchParams.get('annee')) || (await fiscalStart());
	const { rows } = await assetSchedule(year);
	const content = toCsv(
		[
			'Compte',
			'Libellé',
			'Date',
			'Durée',
			'Valeur',
			'Dotation',
			'Cumul',
			'Reste à amortir',
			'Fiches'
		],
		rows.map((row) => [
			row.accountCode,
			row.label,
			row.date,
			row.years,
			toDecimalString(row.amountCents),
			toDecimalString(row.yearCents),
			toDecimalString(row.cumulatedCents),
			toDecimalString(row.netCents),
			row.shares.map((share) => share.equipment.reference).join(', ')
		])
	);
	return new Response(content, {
		headers: {
			'content-type': 'text/csv; charset=utf-8',
			'content-disposition': `attachment; filename="amortissements-${year}.csv"`
		}
	});
};
