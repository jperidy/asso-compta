import { error } from '@sveltejs/kit';
import { chapterBySlug, neighbours } from '#lib/domain/manual';
import { canFollow } from '#lib/server/access';
import { disabledModules } from '#lib/server/organization';

export const load = async ({ params, locals }) => {
	const chapter = chapterBySlug(params.chapitre);
	if (!chapter) error(404, 'Ce chapitre n’existe pas.');
	const disabled = await disabledModules();
	const sections = chapter.sections.map((section) => ({
		...section,
		link: section.link && canFollow(locals.user!, disabled, section.link) ? section.link : undefined
	}));
	return { chapter: { ...chapter, sections }, ...neighbours(chapter.slug) };
};
