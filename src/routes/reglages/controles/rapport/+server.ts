import { integrityReport } from '#lib/server/services/integrity';

export const GET = async ({ url }) => {
	const { text } = await integrityReport(url.searchParams.get('note') ?? '');
	return new Response(text, {
		headers: {
			'content-type': 'text/plain; charset=utf-8',
			'content-disposition': 'attachment; filename="rapport-controle.txt"'
		}
	});
};
