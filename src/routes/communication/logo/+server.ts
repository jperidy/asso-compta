import { error } from '@sveltejs/kit';
import { db } from '#lib/server/db';

// The logo shown at the top of every message: public, because the readers of the messages have no account
export const GET = async () => {
	const org = await db().organization.findUniqueOrThrow({ where: { id: 1 } });
	if (!org.logo || !org.logoMimeType) error(404, 'Pas de logo.');
	return new Response(new Uint8Array(org.logo), {
		headers: { 'content-type': org.logoMimeType, 'cache-control': 'public, max-age=86400' }
	});
};
