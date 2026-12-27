import { redirect } from '@sveltejs/kit';

/** The former list of clients and suppliers: old links and bookmarks still lead somewhere */
export const GET = ({ url }) => {
	const view = { CLIENT: 'clients', SUPPLIER: 'fournisseurs' }[url.searchParams.get('type') ?? ''];
	const query = new URLSearchParams();
	if (view) query.set('vue', view);
	const q = url.searchParams.get('q');
	if (q) query.set('q', q);
	redirect(308, `/repertoire${query.size ? `?${query}` : ''}`);
};
