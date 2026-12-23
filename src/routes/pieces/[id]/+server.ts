import { error } from '@sveltejs/kit';
import { canReadAttachment } from '#lib/domain/attachment-access';
import { readAttachment } from '#lib/server/services/attachments';

export const GET = async ({ params, locals }) => {
	const file = await readAttachment(Number(params.id));
	if (!file) error(404, 'Justificatif introuvable.');
	// The session says who is asking, not what they may read: that depends on the record of the file
	if (!locals.user || !canReadAttachment(locals.user.access, file)) {
		error(403, 'Vous n’avez pas accès à ce fichier.');
	}
	if (!file.content) error(404, 'Ce fichier n’est plus dans le stockage des justificatifs.');
	return new Response(new Uint8Array(file.content), {
		headers: {
			'content-type': file.mimeType,
			'content-disposition': `inline; filename*=UTF-8''${encodeURIComponent(file.fileName)}`
		}
	});
};
