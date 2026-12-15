import { searchAll } from '#lib/server/services/search';

export const load = async ({ url, locals }) => {
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
	return { q, groups: await searchAll(q, locals.user?.access ?? '') };
};
