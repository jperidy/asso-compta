import { error } from '@sveltejs/kit';
import { db } from '#lib/server/db';
import { whiteLogo } from '#lib/server/png';

// The logo shown at the top of every message: public, because the readers of the messages have no account
export const GET = async () => {
	const org = await db().organization.findUniqueOrThrow({ where: { id: 1 } });
	if (!org.logo || !org.logoMimeType) error(404, 'Pas de logo.');
	const original = Buffer.from(org.logo);
	const white = org.mailLogoWhite && org.logoMimeType === 'image/png' ? whiteLogo(original) : null;
	return new Response(new Uint8Array(white ?? original), {
		headers: {
			'content-type': white ? 'image/png' : org.logoMimeType,
			'cache-control': 'public, max-age=86400'
		}
	});
};
