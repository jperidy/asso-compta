import { describe, expect, it } from 'vitest';
import {
	blocksText,
	blocksToMarkdown,
	parseMarkdown,
	type Block
} from '../../src/lib/domain/mail-markdown';

const again = (markdown: string) => blocksToMarkdown(parseMarkdown(markdown));

describe('blocks written back as Markdown', () => {
	const samples = [
		'## Titre\n\nUn **gras**, un *italique* et un [lien](https://exemple.test/a).',
		'- un\n- deux\n\n1. a\n2. b',
		'> une citation\n\n> [!info] un encadré',
		'[[Réserver|https://exemple.test/r]]',
		'## Programme\n\nSamedi : **stage** voile.\n\n---\n\nÀ bientôt',
		'Une ligne\nUne autre ligne',
		'**_gras et italique_** puis _italique **et gras**_',
		'![Le port](https://exemple.test/port.jpg)',
		'> ligne un\n> ligne deux\n\n> [!info] première\n> suite'
	];

	it.each(samples)('is stable: %s', (markdown) => {
		const once = again(markdown);
		expect(again(once)).toBe(once);
		expect(blocksText(parseMarkdown(once))).toBe(blocksText(parseMarkdown(markdown)));
	});

	it('keeps the structure of every sample', () => {
		for (const markdown of samples) {
			const types = (b: Block[]) => b.map((x) => x.type);
			expect(types(parseMarkdown(again(markdown)))).toEqual(types(parseMarkdown(markdown)));
		}
	});

	it('reads back any plain text unchanged, whatever signs it holds', () => {
		const texts = [
			'2*3*4',
			'a_b_c',
			'_début et fin_',
			'## pas un titre',
			'- pas une liste',
			'1. pas une liste',
			'1) non plus',
			'> pas une citation',
			'[[pas un bouton|https://exemple.test]]',
			'[pas un lien](https://exemple.test)',
			'![pas une image](https://exemple.test/a.png)',
			'---',
			'***',
			'**pas du gras**',
			'une barre \\ inversée et \\* un astérisque',
			'[!info] pas un encadré',
			'fin avec _',
			'prix : 10 * 2 = 20'
		];
		for (const text of texts) {
			const markdown = blocksToMarkdown([{ type: 'p', children: [{ type: 'text', text }] }]);
			expect(blocksText(parseMarkdown(markdown)), text).toBe(text);
			for (const type of ['ul', 'ol'] as const) {
				const written = blocksToMarkdown([{ type, items: [[{ type: 'text', text }]] }]);
				expect(parseMarkdown(written)[0]?.type, text).toBe(type);
			}
			const title = blocksToMarkdown([{ type: 'h2', children: [{ type: 'text', text }] }]);
			expect(
				parseMarkdown(title).map((b) => b.type),
				text
			).toEqual(['h2']);
		}
	});

	it('reads back random text unchanged', () => {
		const alphabet = [
			'a',
			'b',
			' ',
			'*',
			'_',
			'[',
			']',
			'(',
			')',
			'#',
			'>',
			'-',
			'.',
			'1',
			'\\',
			'!',
			'|'
		];
		let seed = 7;
		const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648);
		for (let n = 0; n < 400; n++) {
			let text = '';
			for (let i = 0, length = 1 + (next() % 14); i < length; i++)
				text += alphabet[next() % alphabet.length];
			text = text.trim();
			if (!text) continue;
			const markdown = blocksToMarkdown([{ type: 'p', children: [{ type: 'text', text }] }]);
			const read = parseMarkdown(markdown);
			expect(
				read.map((b) => b.type),
				JSON.stringify(text)
			).toEqual(['p']);
			expect(blocksText(read), JSON.stringify(text)).toBe(text);
		}
	});

	it('drops what cannot be sent: empty blocks, unsafe links and buttons without an address', () => {
		const markdown = blocksToMarkdown([
			{ type: 'p', children: [] },
			{
				type: 'p',
				children: [
					{ type: 'link', href: 'javascript:alert(1)', children: [{ type: 'text', text: 'x' }] }
				]
			},
			{ type: 'button', label: 'Aller', href: 'pas une adresse' }
		]);
		expect(markdown).not.toContain('javascript');
		expect(markdown).not.toContain('[[');
		expect(markdown).toContain('Aller');
	});

	it('moves spaces out of the emphasis marks', () => {
		const markdown = blocksToMarkdown([
			{
				type: 'p',
				children: [
					{ type: 'text', text: 'a' },
					{ type: 'strong', children: [{ type: 'text', text: ' gras ' }] },
					{ type: 'text', text: 'b' }
				]
			}
		]);
		expect(markdown).toBe('a **gras** b');
	});
});
