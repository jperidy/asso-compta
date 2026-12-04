import { error } from '@sveltejs/kit';
import { BusinessError } from '#lib/server/errors';
import { salesPdf } from '#lib/server/pdf/sales-document';

export const GET = async ({ params }) => {
	const pdf = await salesPdf(Number(params.id)).catch((reason) => {
		if (reason instanceof BusinessError) error(404, reason.message);
		throw reason;
	});
	return new Response(new Uint8Array(pdf.content), {
		headers: {
			'content-type': 'application/pdf',
			'content-disposition': `inline; filename="${pdf.fileName}"`
		}
	});
};
