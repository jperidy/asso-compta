import { redirect } from '@sveltejs/kit';

/** The former list of members, with its filters: old links and bookmarks still lead somewhere */
export const GET = ({ url }) => redirect(308, `/repertoire${url.search}`);
