import { fiscalStart } from '#lib/server/services/inventory';
import { inventoryWorkbook } from '#lib/server/services/register';

export const GET = async ({ url }) => {
	const year = Number(url.searchParams.get('annee')) || (await fiscalStart());
	const { content, label } = await inventoryWorkbook(year);
	return new Response(content, {
		headers: {
			'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
			'content-disposition': `attachment; filename="inventaire-des-immobilisations-${label}.xlsx"`
		}
	});
};
