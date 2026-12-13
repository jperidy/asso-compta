import { error } from '@sveltejs/kit';
import { completeBackup } from '#lib/server/backup';

export const GET = async ({ params }) => {
	const content = await completeBackup(params.name).catch(() =>
		error(404, 'Sauvegarde introuvable.')
	);
	return new Response(new Uint8Array(content), {
		headers: {
			'content-type': 'application/octet-stream',
			'content-disposition': `attachment; filename="${params.name}"`
		}
	});
};
