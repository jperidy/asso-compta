import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { chapterBySlug, manual, neighbours } from '#lib/domain/manual';
import { canFollow } from '#lib/server/access';

const links = manual.flatMap((chapter) =>
	chapter.sections.flatMap((section) => (section.link ? [section.link.href] : []))
);

/** The manual links to fixed addresses only: a `[id]` folder would accept any typo */
const hasPage = (href: string) => existsSync(`src/routes${href.split('?')[0]}/+page.svelte`);

describe('user manual', () => {
	it('has one address per chapter and one title per section of a chapter', () => {
		expect(new Set(manual.map((chapter) => chapter.slug)).size).toBe(manual.length);
		for (const chapter of manual) {
			const titles = chapter.sections.map((section) => section.title);
			expect(new Set(titles).size).toBe(titles.length);
		}
	});

	it('says something in every section', () => {
		for (const section of manual.flatMap((chapter) => chapter.sections)) {
			expect(section.text || section.steps?.length || section.points?.length).toBeTruthy();
		}
	});

	it('only links to pages that exist', () => {
		expect(links.filter((href) => !hasPage(href))).toEqual([]);
	});

	it('offers only the links the reader may follow', () => {
		const admin = {
			access:
				'administration:write,depenses:write,ventes:write,tresorerie:write,budget:write,materiel:write'
		};
		const editor = { access: 'depenses:write,ventes:write,tresorerie:read' };
		const viewer = { access: 'depenses:read' };
		const add = { href: '/depenses/nouvelle', write: true };
		expect(canFollow(admin, [], { href: '/reglages/ouverture' })).toBe(true);
		expect(canFollow(editor, [], { href: '/reglages/ouverture' })).toBe(false);
		expect(canFollow(editor, [], { href: '/inventaire/import' })).toBe(false);
		expect(canFollow(editor, [], { href: '/ventes/import', write: true })).toBe(false);
		expect(canFollow(editor, [], add)).toBe(true);
		expect(canFollow(viewer, [], add)).toBe(false);
		expect(canFollow(viewer, [], { href: '/depenses' })).toBe(true);
		expect(canFollow(editor, [], { href: '/banque/operations' })).toBe(true);
		expect(canFollow(editor, [], { href: '/banque/importer', write: true })).toBe(false);
		expect(canFollow(editor, [], { href: '/budget' })).toBe(false);
		expect(canFollow(admin, ['budget'], { href: '/budget' })).toBe(false);
		expect(canFollow(editor, [], { href: '/ventes?type=devis' })).toBe(true);
	});

	it('reads in order', () => {
		expect(chapterBySlug('commencer')?.title).toBe('Pour commencer');
		expect(neighbours('commencer').previous).toBeUndefined();
		expect(neighbours('commencer').next?.slug).toBe(manual[1]!.slug);
		expect(neighbours(manual.at(-1)!.slug).next).toBeUndefined();
		expect(neighbours('absent')).toEqual({ previous: undefined, next: undefined });
	});
});
