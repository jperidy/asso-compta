import { describe, expect, it } from 'vitest';
import { parseInline, parseMarkdown, safeUrl, linksOf } from '#lib/domain/mail-markdown';
import {
	colorProblem,
	contentHash,
	contrast,
	renderMessage,
	type Brand
} from '#lib/domain/mail-template';

const brand: Brand = {
	name: 'Centre nautique Exemple',
	address: '1 quai du Port, 29680 Exemple',
	phone: '02 00 00 00 00',
	email: 'contact@exemple.test',
	siteUrl: 'https://exemple.test',
	logoUrl: '',
	color: '#03797e',
	accent: '#d29e00',
	signature: 'L’équipe du centre',
	footer: ''
};
const base = {
	subject: 'Ouverture de la saison',
	preview: 'Les inscriptions ouvrent',
	body: '## Bonne nouvelle\n\nLes **stages** ouvrent.',
	signer: 'Robin',
	greeting: 'Bonjour,',
	unsubscribeUrl: 'https://exemple.test/desinscription/abc',
	privacyUrl: ''
};

describe('markdown', () => {
	it('reads titles, emphasis, lists, quotes, buttons and boxes', () => {
		const blocks = parseMarkdown(
			'## Titre\n\nUn **gras** et un *italique*.\n\n- un\n- deux\n\n1. a\n2. b\n\n> citation\n\n> [!info] Attention\n\n[[Réserver|https://exemple.test/r]]\n\n---'
		);
		expect(blocks.map((b) => b.type)).toEqual([
			'h2',
			'p',
			'ul',
			'ol',
			'quote',
			'callout',
			'button',
			'hr'
		]);
		expect(blocks[5]).toMatchObject({ type: 'callout', kind: 'info' });
	});
	it('reads every box, even when written right after another line of a quote', () => {
		const blocks = parseMarkdown('> une info\n>[!info] première\n\n>[!info] seconde');
		expect(blocks.map((b) => b.type)).toEqual(['quote', 'callout', 'callout']);
	});
	it('keeps only safe links and never reads raw html', () => {
		expect(safeUrl('javascript:alert(1)')).toBeNull();
		expect(safeUrl('https://exemple.test/a?b=1')).toBe('https://exemple.test/a?b=1');
		expect(safeUrl('mailto:a@exemple.test')).toBe('mailto:a@exemple.test');
		expect(parseInline('[x](javascript:alert)')).toEqual([{ type: 'text', text: 'x' }]);
		const { html } = renderMessage(brand, { ...base, body: '<script>alert(1)</script> <b>x</b>' });
		expect(html).not.toContain('<script>alert');
		expect(html).toContain('&lt;script&gt;');
	});
	it('refuses a button to an unsafe address', () => {
		expect(parseMarkdown('[[Cliquer|javascript:x]]')).toEqual([
			{ type: 'p', children: [{ type: 'text', text: 'Cliquer' }] }
		]);
	});
	it('lists links and images to check them', () => {
		const links = linksOf(
			parseMarkdown('![](https://exemple.test/a.png)\n\n[ici](http://exemple.test)')
		);
		expect(links).toEqual([
			{ href: 'https://exemple.test/a.png', image: true, alt: '' },
			{ href: 'http://exemple.test', image: false }
		]);
	});
});

describe('the message', () => {
	it('names the centre, greets, signs and carries the unsubscription', () => {
		const { html, text, problems } = renderMessage(brand, base);
		expect(renderMessage(brand, { ...base, body: '[[Go|https://exemple.test]]' }).html).not.toMatch(
			/min-height/
		);
		expect(html).toContain('Centre nautique Exemple');
		expect(html).toContain('lang="fr"');
		expect(html).toContain('Bonjour,');
		expect(html).toContain('Se désinscrire de toutes nos communications');
		expect(html).toContain('https://exemple.test/desinscription/abc');
		expect(text).toContain('BONNE NOUVELLE');
		expect(text).toContain(
			'Se désinscrire de toutes nos communications : https://exemple.test/desinscription/abc'
		);
		expect(problems).toEqual([]);
	});
	it('marks a test and says the link does nothing', () => {
		const { subject, html } = renderMessage(brand, { ...base, test: true });
		expect(subject).toBe('[TEST] Ouverture de la saison');
		expect(html).toContain('ne désinscrit personne');
	});
	it('warns about an empty or shouting subject, a missing alternative text and plain links', () => {
		const { problems } = renderMessage(brand, {
			...base,
			subject: 'GRATUIT GRATUIT GRATUIT',
			body: '![](https://exemple.test/a.png)\n\n[lien](http://exemple.test)'
		});
		expect(problems.join('\n')).toMatch(/majuscules/);
		expect(problems.join('\n')).toMatch(/texte alternatif/);
		expect(problems.join('\n')).toMatch(/pas sécurisé/);
		expect(renderMessage(brand, { ...base, subject: '' }).problems[0]).toMatch(/objet est vide/);
	});
});

describe('colours and fingerprints', () => {
	it('checks the contrast of the header', () => {
		expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 0);
		expect(colorProblem('#03797e')).toBeNull();
		expect(colorProblem('#ffee99')).toMatch(/trop claire/);
		expect(colorProblem('blue')).toMatch(/#rrggbb/);
	});
	it('changes when the text changes', () => {
		expect(contentHash(['a', 'b'])).toBe(contentHash(['a', 'b']));
		expect(contentHash(['a', 'b'])).not.toBe(contentHash(['a', 'c']));
	});
});

describe('dark mode', () => {
	it('ships dark rules in one media query that the preview can force', () => {
		const { html } = renderMessage(brand, {
			subject: 'Sujet',
			preview: '',
			greeting: 'Bonjour,',
			body: 'Texte\n\n[[Réserver|https://exemple.fr/r]]',
			signer: '',
			unsubscribeUrl: 'https://exemple.fr/u',
			privacyUrl: ''
		});
		expect(html.split('prefers-color-scheme: dark')).toHaveLength(2);
		expect(html).toContain('class="bt"');
		expect(html).toContain('class="card"');
	});
});
