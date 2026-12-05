import { isLineState } from '#lib/domain/bank';
import { today } from '#lib/domain/dates';
import { bankCsv } from '#lib/server/exports/bank';

export const GET = async ({ url }) => {
	const state = url.searchParams.get('etat') ?? '';
	const content = await bankCsv({
		accountId: Number(url.searchParams.get('compte')) || undefined,
		state: isLineState(state) ? state : undefined,
		search: url.searchParams.get('texte') ?? '',
		year: Number(url.searchParams.get('annee')) || undefined
	});
	return new Response(content, {
		headers: {
			'content-type': 'text/csv; charset=utf-8',
			'content-disposition': `attachment; filename="operations-bancaires-${today()}.csv"`
		}
	});
};
