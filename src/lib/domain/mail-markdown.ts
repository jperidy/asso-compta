/**
 * The small Markdown of the messages: titles, bold, italic, lists, quotes, links, images, a rule,
 * a button and a box. Raw HTML is never read: it comes out as text.
 */

export type Inline =
	| { type: 'text'; text: string }
	| { type: 'strong'; children: Inline[] }
	| { type: 'em'; children: Inline[] }
	| { type: 'link'; href: string; children: Inline[] }
	| { type: 'image'; src: string; alt: string }
	| { type: 'br' };

export type Block =
	| { type: 'h2' | 'h3'; children: Inline[] }
	| { type: 'p'; children: Inline[] }
	| { type: 'ul' | 'ol'; items: Inline[][] }
	| { type: 'quote'; children: Inline[] }
	| { type: 'callout'; kind: string; children: Inline[] }
	| { type: 'button'; label: string; href: string }
	| { type: 'image'; src: string; alt: string }
	| { type: 'hr' };

/** Only these ways of linking are kept; anything else (javascript:, data:…) is dropped */
export const safeUrl = (value: string) => {
	const url = value.trim();
	return /^(https?:\/\/|mailto:)[^\s<>"']+$/i.test(url) ? url : null;
};

const INLINE =
	/\\([\\*_[\]#>.)-])|!\[([^\]]*)\]\(([^)\s]+)\)|\[((?:\\.|[^\]\\])+)\]\(([^)\s]+)\)|\*\*(.+?)\*\*|(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])|(?<![\w_])_(?!\s)(.+?)(?<!\s)_(?![\w_])|\n/s;

export function parseInline(source: string): Inline[] {
	const out: Inline[] = [];
	let rest = source;
	while (rest) {
		const match = INLINE.exec(rest);
		if (!match) {
			out.push({ type: 'text', text: rest });
			break;
		}
		if (match.index) out.push({ type: 'text', text: rest.slice(0, match.index) });
		rest = rest.slice(match.index + match[0].length);
		const [whole, escaped, alt, src, label, href, strong, em1, em2] = match;
		if (escaped !== undefined) out.push({ type: 'text', text: escaped });
		else if (whole === '\n') out.push({ type: 'br' });
		else if (src !== undefined) {
			const safe = safeUrl(src);
			out.push(
				safe ? { type: 'image', src: safe, alt: alt ?? '' } : { type: 'text', text: alt ?? '' }
			);
		} else if (href !== undefined) {
			const safe = safeUrl(href);
			const children = parseInline(label!);
			if (safe) out.push({ type: 'link', href: safe, children });
			else out.push(...children);
		} else if (strong !== undefined) out.push({ type: 'strong', children: parseInline(strong) });
		else out.push({ type: 'em', children: parseInline((em1 ?? em2)!) });
	}
	return out;
}

export function parseMarkdown(source: string): Block[] {
	const blocks: Block[] = [];
	const chunks = source.replace(/\r\n?/g, '\n').split(/\n{2,}/);
	for (const raw of chunks) {
		const chunk = raw.trim();
		if (!chunk) continue;
		const lines = chunk.split('\n');
		const first = lines[0]!;
		if (/^(-{3,}|\*{3,}|_{3,})$/.test(chunk)) {
			blocks.push({ type: 'hr' });
		} else if (/^#{1,6}\s+/.test(first)) {
			const level = first.match(/^#+/)![0].length;
			blocks.push({
				type: level >= 3 ? 'h3' : 'h2',
				children: parseInline(first.replace(/^#+\s+/, ''))
			});
			const after = lines.slice(1).join('\n').trim();
			if (after) blocks.push(...parseMarkdown(after));
		} else if (/^\[\[([^\]|]+)\|([^\]]+)\]\]$/.test(chunk)) {
			const [, label, url] = /^\[\[([^\]|]+)\|([^\]]+)\]\]$/.exec(chunk)!;
			const href = safeUrl(url!);
			if (href) blocks.push({ type: 'button', label: label!.trim(), href });
			else blocks.push({ type: 'p', children: [{ type: 'text', text: label!.trim() }] });
		} else if (lines.every((line) => /^\s*[-*]\s+/.test(line))) {
			blocks.push({
				type: 'ul',
				items: lines.map((line) => parseInline(line.replace(/^\s*[-*]\s+/, '')))
			});
		} else if (lines.every((line) => /^\s*\d+[.)]\s+/.test(line))) {
			blocks.push({
				type: 'ol',
				items: lines.map((line) => parseInline(line.replace(/^\s*\d+[.)]\s+/, '')))
			});
		} else if (lines.every((line) => /^>/.test(line))) {
			const groups: string[][] = [];
			for (const line of lines) {
				const content = line.replace(/^>\s?/, '');
				if (!groups.length || /^\s*\[!\w+\]/.test(content)) groups.push([content]);
				else groups.at(-1)!.push(content);
			}
			for (const group of groups) {
				const inner = group.join('\n');
				const box = /^\s*\[!(\w+)\]\s*/.exec(inner);
				if (box) {
					blocks.push({
						type: 'callout',
						kind: box[1]!.toLowerCase(),
						children: parseInline(inner.slice(box[0].length))
					});
				} else blocks.push({ type: 'quote', children: parseInline(inner) });
			}
		} else if (/^!\[[^\]]*\]\([^)\s]+\)$/.test(chunk)) {
			const inline = parseInline(chunk)[0];
			if (inline?.type === 'image')
				blocks.push({ type: 'image', src: inline.src, alt: inline.alt });
			else blocks.push({ type: 'p', children: parseInline(chunk) });
		} else {
			blocks.push({ type: 'p', children: parseInline(chunk) });
		}
	}
	return blocks;
}

export const escapeHtml = (text: string) =>
	text
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');

export function inlineText(nodes: Inline[]): string {
	return nodes
		.map((node) => {
			if (node.type === 'text') return node.text;
			if (node.type === 'br') return '\n';
			if (node.type === 'image') return node.alt;
			if (node.type === 'link') {
				const label = inlineText(node.children);
				return label === node.href || node.href === `mailto:${label}`
					? label
					: `${label} (${node.href.replace(/^mailto:/, '')})`;
			}
			return inlineText(node.children);
		})
		.join('');
}

export function blocksText(blocks: Block[]): string {
	return blocks
		.map((block) => {
			switch (block.type) {
				case 'h2':
					return inlineText(block.children).toUpperCase();
				case 'h3':
					return inlineText(block.children);
				case 'p':
					return inlineText(block.children);
				case 'quote':
					return inlineText(block.children)
						.split('\n')
						.map((l) => `> ${l}`)
						.join('\n');
				case 'callout':
					return `[${block.kind}] ${inlineText(block.children)}`;
				case 'ul':
					return block.items.map((item) => `- ${inlineText(item)}`).join('\n');
				case 'ol':
					return block.items.map((item, i) => `${i + 1}. ${inlineText(item)}`).join('\n');
				case 'button':
					return `${block.label} : ${block.href.replace(/^mailto:/, '')}`;
				case 'image':
					return block.alt ? `[Image : ${block.alt}]` : '';
				case 'hr':
					return '----';
			}
		})
		.filter(Boolean)
		.join('\n\n');
}

/** Links and images found in the message, to check them */
export function linksOf(blocks: Block[]) {
	const found: { href: string; image: boolean; alt?: string }[] = [];
	const walk = (nodes: Inline[]) => {
		for (const node of nodes) {
			if (node.type === 'link') {
				found.push({ href: node.href, image: false });
				walk(node.children);
			} else if (node.type === 'image') found.push({ href: node.src, image: true, alt: node.alt });
			else if (node.type === 'strong' || node.type === 'em') walk(node.children);
		}
	};
	for (const block of blocks) {
		if ('children' in block) walk(block.children);
		else if (block.type === 'ul' || block.type === 'ol') block.items.forEach(walk);
		else if (block.type === 'button') found.push({ href: block.href, image: false });
		else if (block.type === 'image') found.push({ href: block.src, image: true, alt: block.alt });
	}
	return found;
}

const word = /[A-Za-z0-9]/;

function escapeText(text: string) {
	let out = '';
	for (let i = 0; i < text.length; i++) {
		const char = text[i]!;
		if (char === '\\' || char === '*' || char === '[' || char === ']') out += `\\${char}`;
		else if (char === '_' && !(word.test(text[i - 1] ?? '') && word.test(text[i + 1] ?? '')))
			out += '\\_';
		else out += char;
	}
	return out;
}

function inlineMarkdown(nodes: Inline[], underscore = false, inLine = false): string {
	const merged: Inline[] = [];
	for (const node of nodes) {
		const last = merged.at(-1);
		if (node.type === 'text' && last?.type === 'text') last.text += node.text;
		else merged.push(node.type === 'text' ? { ...node } : node);
	}
	const hasStrong = (list: Inline[]): boolean =>
		list.some((n) => n.type === 'strong' || ('children' in n && hasStrong(n.children)));
	return merged
		.map((node) => {
			switch (node.type) {
				case 'text':
					return escapeText(node.text.replace(/\u00a0/g, ' '));
				case 'br':
					return inLine ? ' ' : '\n';
				case 'image':
					return `![${node.alt.replace(/[[\]]/g, '')}](${node.src})`;
				case 'link': {
					const label = inlineMarkdown(node.children, underscore, inLine);
					const href = safeUrl(node.href);
					return href && label.trim() ? `[${label}](${href.replace(/\)/g, '%29')})` : label;
				}
				case 'strong':
				case 'em': {
					const useUnderscore = node.type === 'em' && (underscore || hasStrong(node.children));
					const mark = node.type === 'strong' ? '**' : useUnderscore ? '_' : '*';
					const inner = inlineMarkdown(node.children, underscore || node.type === 'strong', inLine);
					const lead = /^\s*/.exec(inner)![0];
					const core = inner.trim();
					if (!core) return inner;
					const tail = inner.slice(lead.length + core.length);
					return `${lead}${mark}${core}${mark}${tail}`;
				}
			}
		})
		.join('');
}

/** At the start of a line, characters that would otherwise begin a title, a list or a quote */
const guardLines = (text: string) =>
	text
		.replace(/\n{2,}/g, '\n')
		.split('\n')
		.map((line) =>
			line
				.trim()
				.replace(/^([#>-])/, '\\$1')
				.replace(/^(\d+)([.)])/, '$1\\$2')
		)
		.filter(Boolean)
		.join('\n');

const oneLine = (nodes: Inline[]) => guardLines(inlineMarkdown(nodes, false, true));

/** The Markdown that reads back as these blocks (what the visual editor stores) */
export function blocksToMarkdown(blocks: Block[]): string {
	const out: string[] = [];
	for (const block of blocks) {
		switch (block.type) {
			case 'h2':
			case 'h3': {
				const text = oneLine(block.children);
				if (text) out.push(`${block.type === 'h2' ? '##' : '###'} ${text}`);
				break;
			}
			case 'p': {
				const text = guardLines(inlineMarkdown(block.children));
				if (text) out.push(text);
				break;
			}
			case 'ul':
			case 'ol': {
				const items = block.items.map(oneLine).filter(Boolean);
				if (items.length)
					out.push(
						items
							.map((item, i) => (block.type === 'ul' ? `- ${item}` : `${i + 1}. ${item}`))
							.join('\n')
					);
				break;
			}
			case 'quote': {
				const text = guardLines(inlineMarkdown(block.children));
				if (text)
					out.push(
						text
							.split('\n')
							.map((line) => `> ${line}`)
							.join('\n')
					);
				break;
			}
			case 'callout': {
				const [first, ...more] = guardLines(inlineMarkdown(block.children)).split('\n');
				const kind = block.kind.replace(/\W/g, '') || 'info';
				out.push(
					[`> [!${kind}] ${first ?? ''}`.trimEnd(), ...more.map((l) => `> ${l}`)].join('\n')
				);
				break;
			}
			case 'button': {
				const label = block.label.replace(/[\]|[\n]/g, ' ').trim();
				const href = safeUrl(block.href)?.replace(/]/g, '%5D');
				if (!label) break;
				out.push(href ? `[[${label}|${href}]]` : escapeText(label));
				break;
			}
			case 'image': {
				const src = safeUrl(block.src);
				if (src) out.push(`![${block.alt.replace(/[[\]]/g, '')}](${src})`);
				break;
			}
			case 'hr':
				out.push('---');
				break;
		}
	}
	return out.join('\n\n');
}
