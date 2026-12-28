import { error } from '@sveltejs/kit';
import { canReadAttachment } from '#lib/domain/attachment-access';
import { findAttachment, isShown, openAttachmentFile } from '#lib/server/services/attachments';

export const GET = async ({ params, locals, request }) => {
	const file = await findAttachment(Number(params.id));
	if (!file) error(404, 'Justificatif introuvable.');
	// The session says who is asking, not what they may read: that depends on the record of the file
	if (!locals.user || !canReadAttachment(locals.user.access, file)) {
		error(403, 'Vous n’avez pas accès à ce fichier.');
	}
	// A picture may stay in the browser, which asks each time whether it changed; a document never does
	const headers: Record<string, string> = file.isPhoto
		? { 'cache-control': 'private, no-cache', etag: `"${file.sha256}"` }
		: { 'cache-control': 'no-store' };
	if (file.isPhoto && request.headers.get('if-none-match') === headers.etag) {
		return new Response(null, { status: 304, headers });
	}
	const body = await openAttachmentFile(file);
	if (!body) error(404, 'Ce fichier n’est plus dans le stockage des justificatifs.');
	return new Response(body, {
		headers: {
			...headers,
			'content-type': file.mimeType,
			'content-length': String(file.size),
			'content-disposition': `${isShown(file.mimeType) ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(file.fileName)}`
		}
	});
};
