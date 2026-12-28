import { redirect } from '@sveltejs/kit';

/** Projects were called events: links already sent by e-mail still lead there */
export const GET = ({ params, url }) =>
	redirect(308, `/actions/projets${params.path ? `/${params.path}` : ''}${url.search}`);
