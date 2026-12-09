import { agreementsCsv } from '#lib/server/exports/agreements';

export const GET = async () =>
	new Response(await agreementsCsv(), {
		headers: {
			'content-type': 'text/csv; charset=utf-8',
			'content-disposition': 'attachment; filename="conventions.csv"'
		}
	});
