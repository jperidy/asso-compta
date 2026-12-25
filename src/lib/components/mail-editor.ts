import { safeUrl, type Block, type Inline } from '#lib/domain/mail-markdown';

/** The visual editor of a message: an editable document that reads and writes the blocks of the Markdown */

export const buttonClasses =
	'inline-block rounded-md bg-primary px-5 py-2.5 font-semibold text-white';

function make<K extends keyof HTMLElementTagNameMap>(
	tag: K,
	attributes: Record<string, string> = {},
	...children: (Node | string)[]
) {
	const element = document.createElement(tag);
	for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
	element.append(...children);
	return element;
}

function inlineNodes(nodes: Inline[]): Node[] {
	return nodes.map((node) => {
		switch (node.type) {
			case 'text':
				return document.createTextNode(node.text);
			case 'br':
				return make('br');
			case 'strong':
				return make('strong', {}, ...inlineNodes(node.children));
			case 'em':
				return make('em', {}, ...inlineNodes(node.children));
			case 'image':
				return make('img', { src: node.src, alt: node.alt });
			case 'link':
				return make('a', { href: node.href }, ...inlineNodes(node.children));
		}
	});
}

const withBreak = (element: HTMLElement) => {
	if (!element.childNodes.length) element.append(make('br'));
	return element;
};

function blockNode(block: Block): Node {
	switch (block.type) {
		case 'h2':
		case 'h3':
		case 'p':
			return withBreak(make(block.type, {}, ...inlineNodes(block.children)));
		case 'ul':
		case 'ol':
			return make(
				block.type,
				{},
				...block.items.map((item) => withBreak(make('li', {}, ...inlineNodes(item))))
			);
		case 'quote':
			return withBreak(make('blockquote', {}, ...inlineNodes(block.children)));
		case 'callout':
			return withBreak(
				make('aside', { 'data-callout': block.kind }, ...inlineNodes(block.children))
			);
		case 'button':
			return buttonNode(block.label, block.href);
		case 'image':
			return make('p', {}, make('img', { src: block.src, alt: block.alt }));
		case 'hr':
			return make('hr');
	}
}

export function buttonNode(label: string, href: string) {
	return make(
		'div',
		{
			'data-button': '',
			'data-href': href,
			contenteditable: 'false',
			role: 'button',
			tabindex: '0'
		},
		make('span', { class: buttonClasses }, label)
	);
}

export function fill(root: HTMLElement, blocks: Block[]) {
	const nodes = blocks.map(blockNode);
	root.replaceChildren(...(nodes.length ? nodes : [withBreak(make('p'))]));
}

function inlineOf(parent: Node | Node[]): Inline[] {
	const out: Inline[] = [];
	for (const node of Array.isArray(parent) ? parent : parent.childNodes) {
		if (node.nodeType === Node.TEXT_NODE) {
			out.push({ type: 'text', text: node.textContent ?? '' });
			continue;
		}
		if (!(node instanceof HTMLElement)) continue;
		const tag = node.tagName;
		if (tag === 'BR') out.push({ type: 'br' });
		else if (tag === 'B' || tag === 'STRONG')
			out.push({ type: 'strong', children: inlineOf(node) });
		else if (tag === 'I' || tag === 'EM') out.push({ type: 'em', children: inlineOf(node) });
		else if (tag === 'IMG') {
			const src = safeUrl(node.getAttribute('src') ?? '');
			if (src) out.push({ type: 'image', src, alt: node.getAttribute('alt') ?? '' });
		} else if (tag === 'A') {
			const href = safeUrl(node.getAttribute('href') ?? '');
			const children = inlineOf(node);
			if (href) out.push({ type: 'link', href, children });
			else out.push(...children);
		} else if (tag === 'DIV' || tag === 'P') {
			if (out.length && out.at(-1)!.type !== 'br') out.push({ type: 'br' });
			out.push(...inlineOf(node));
		} else out.push(...inlineOf(node));
	}
	return out;
}

const BLOCK_TAGS = new Set([
	'H1',
	'H2',
	'H3',
	'H4',
	'H5',
	'H6',
	'P',
	'UL',
	'OL',
	'BLOCKQUOTE',
	'ASIDE',
	'HR',
	'DIV'
]);

/** What the editor holds, as the blocks of a message */
export function read(root: HTMLElement): Block[] {
	const blocks: Block[] = [];
	let loose: Inline[] = [];
	const flush = () => {
		if (loose.length) blocks.push({ type: 'p', children: loose });
		loose = [];
	};
	for (const node of root.childNodes) {
		if (!(node instanceof HTMLElement) || !BLOCK_TAGS.has(node.tagName)) {
			loose.push(...inlineOf([node]));
			continue;
		}
		flush();
		const tag = node.tagName;
		if (node.hasAttribute('data-button')) {
			blocks.push({
				type: 'button',
				label: node.textContent?.trim() ?? '',
				href: node.getAttribute('data-href') ?? ''
			});
		} else if (tag === 'H1' || tag === 'H2') blocks.push({ type: 'h2', children: inlineOf(node) });
		else if (tag === 'H3' || tag === 'H4' || tag === 'H5' || tag === 'H6')
			blocks.push({ type: 'h3', children: inlineOf(node) });
		else if (tag === 'UL' || tag === 'OL') {
			const items = [...node.querySelectorAll(':scope > li')].map(inlineOf);
			blocks.push({ type: tag === 'UL' ? 'ul' : 'ol', items });
		} else if (tag === 'BLOCKQUOTE') blocks.push({ type: 'quote', children: inlineOf(node) });
		else if (tag === 'ASIDE')
			blocks.push({
				type: 'callout',
				kind: node.getAttribute('data-callout') || 'info',
				children: inlineOf(node)
			});
		else if (tag === 'HR') blocks.push({ type: 'hr' });
		else blocks.push({ type: 'p', children: inlineOf(node) });
	}
	flush();
	return blocks;
}

/** The block of the document that holds the caret */
export function blockAt(root: HTMLElement, node: Node | null) {
	let current: Node | null = node;
	while (current && current.parentNode !== root) current = current.parentNode;
	return current instanceof HTMLElement ? current : null;
}

function caretInside(element: HTMLElement, atEnd = true) {
	const range = document.createRange();
	range.selectNodeContents(element);
	range.collapse(!atEnd);
	const selection = getSelection();
	selection?.removeAllRanges();
	selection?.addRange(range);
}

/** Turn the block holding the caret into another kind of block, keeping its text */
export function turnInto(root: HTMLElement, tag: 'aside' | 'p') {
	const selection = getSelection();
	const block = blockAt(root, selection?.anchorNode ?? null);
	if (!block || block.hasAttribute('data-button') || /^(UL|OL|HR)$/.test(block.tagName)) return;
	if (tag === 'aside' && block.tagName === 'ASIDE') return turnInto(root, 'p');
	const next = make(tag, tag === 'aside' ? { 'data-callout': 'info' } : {});
	next.append(...block.childNodes);
	if (!next.textContent && !next.querySelector('br')) next.append(make('br'));
	block.replaceWith(next);
	caretInside(next);
}

/** Put a button after the block holding the caret (or at the end), and give it back */
export function insertButton(root: HTMLElement, label: string) {
	const block = blockAt(root, getSelection()?.anchorNode ?? null);
	const node = buttonNode(label, '');
	if (block) block.after(node);
	else root.append(node);
	if (!node.nextElementSibling) node.after(withBreak(make('p')));
	return node;
}

export const isSafe = (url: string) => safeUrl(url) !== null;
