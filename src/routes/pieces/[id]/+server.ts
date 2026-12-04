import { error } from '@sveltejs/kit';
import { readAttachment } from '#lib/server/services/attachments';

export const GET = async ({ params }) => {
	const file = await readAttachment(Number(params.id));
	if (!file) error(404, 'Justificatif introuvable.');
	return new Response(new Uint8Array(file.content), {
		headers: {
			'content-type': file.mimeType,
			'content-disposition': `inline; filename*=UTF-8''${encodeURIComponent(file.fileName)}`
		}
	});
};
