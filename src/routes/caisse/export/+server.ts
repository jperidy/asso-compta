import { cashCsv } from '#lib/server/exports/cash';

export const GET = async ({ url }) => {
	const from = url.searchParams.get('du') ?? undefined;
	const to = url.searchParams.get('au') ?? undefined;
	return new Response(await cashCsv(from, to), {
		headers: {
			'content-type': 'text/csv; charset=utf-8',
			'content-disposition': 'attachment; filename="livre-de-caisse.csv"'
		}
	});
};
