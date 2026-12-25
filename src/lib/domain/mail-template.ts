import {
	escapeHtml,
	linksOf,
	parseMarkdown,
	blocksText,
	type Block,
	type Inline
} from './mail-markdown';

export interface Brand {
	name: string;
	address: string;
	phone: string;
	email: string;
	siteUrl: string;
	logoUrl: string;
	color: string;
	accent: string;
	signature: string;
	footer: string;
}

export interface MessageInput {
	subject: string;
	preview: string;
	body: string;
	signer: string;
	greeting: string;
	unsubscribeUrl: string;
	privacyUrl: string;
	/** A test message: the link does not unsubscribe anyone */
	test?: boolean;
}

const hex = /^#[0-9a-f]{6}$/i;

function luminance(color: string) {
	const [r, g, b] = [1, 3, 5].map((i) => {
		const c = parseInt(color.slice(i, i + 2), 16) / 255;
		return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** WCAG contrast ratio between two `#rrggbb` colours */
export function contrast(a: string, b: string) {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (hi! + 0.05) / (lo! + 0.05);
}

/** Why a brand colour cannot be used for the header (white text on it); null when fine */
export function colorProblem(color: string, label = 'La couleur') {
	if (!hex.test(color)) return `${label} s’écrit #rrggbb.`;
	if (contrast(color, '#ffffff') < 4.5)
		return `${label} est trop claire : le texte blanc dessus ne serait pas lisible.`;
	return null;
}

const text = '#1f2933';
const muted = '#52606d';

export const DARK_MEDIA = '@media (prefers-color-scheme: dark)';
const darkStyle = `<style>${DARK_MEDIA}{.page{background:#10151a!important}.card{background:#1b232b!important}.tx{color:#e4e7eb!important}.mu{color:#9aa5b1!important}.lk{color:#8fd3d3!important}.ln{border-color:#3e4c59!important}.cb{background:#22343a!important}.bt{background:#e4e7eb!important}.bta{color:#102a43!important}}</style>`;

function inlineHtml(nodes: Inline[], brand: Brand): string {
	return nodes
		.map((node) => {
			if (node.type === 'text') return escapeHtml(node.text);
			if (node.type === 'br') return '<br>';
			if (node.type === 'strong') return `<strong>${inlineHtml(node.children, brand)}</strong>`;
			if (node.type === 'em') return `<em>${inlineHtml(node.children, brand)}</em>`;
			if (node.type === 'image') {
				return `<img src="${escapeHtml(node.src)}" alt="${escapeHtml(node.alt)}" width="520" style="max-width:100%;height:auto;border:0;display:block">`;
			}
			return `<a class="lk" href="${escapeHtml(node.href)}" style="color:${brand.color};text-decoration:underline">${inlineHtml(node.children, brand)}</a>`;
		})
		.join('');
}

function blockHtml(block: Block, brand: Brand): string {
	const p = `margin:0 0 16px;font-size:16px;line-height:1.6;color:${text}`;
	switch (block.type) {
		case 'h2':
			return `<h2 class="lk" style="margin:24px 0 12px;font-size:22px;line-height:1.3;color:${brand.color}">${inlineHtml(block.children, brand)}</h2>`;
		case 'h3':
			return `<h3 class="tx" style="margin:20px 0 8px;font-size:18px;line-height:1.3;color:${text}">${inlineHtml(block.children, brand)}</h3>`;
		case 'p':
			return `<p class="tx" style="${p}">${inlineHtml(block.children, brand)}</p>`;
		case 'ul':
		case 'ol':
			return `<${block.type} class="tx" style="${p};padding-left:24px">${block.items
				.map((item) => `<li style="margin:0 0 6px">${inlineHtml(item, brand)}</li>`)
				.join('')}</${block.type}>`;
		case 'quote':
			return `<blockquote class="mu" style="margin:0 0 16px;padding:4px 16px;border-left:4px solid ${brand.accent};color:${muted};font-size:16px;line-height:1.6">${inlineHtml(block.children, brand)}</blockquote>`;
		case 'callout':
			return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px"><tr><td class="cb tx" style="background:#f0f7f7;border-left:4px solid ${brand.color};padding:12px 16px;font-size:16px;line-height:1.6;color:${text}">${inlineHtml(block.children, brand)}</td></tr></table>`;
		case 'button':
			return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 20px"><tr><td class="bt" align="center" style="background:${brand.color};border-radius:6px"><a class="bta" href="${escapeHtml(block.href)}" style="display:inline-block;padding:12px 24px;line-height:20px;text-align:center;color:#ffffff;font-size:16px;font-weight:bold;text-decoration:none">${escapeHtml(block.label)}</a></td></tr></table>`;
		case 'image':
			return `<p style="margin:0 0 16px"><img src="${escapeHtml(block.src)}" alt="${escapeHtml(block.alt)}" width="520" style="max-width:100%;height:auto;border:0;display:block"></p>`;
		case 'hr':
			return `<hr class="ln" style="border:0;border-top:1px solid #d9e2ec;margin:24px 0">`;
	}
}

export interface Rendered {
	html: string;
	text: string;
	/** What to fix before sending, in words */
	problems: string[];
	subject: string;
}

export function renderMessage(brand: Brand, input: MessageInput): Rendered {
	const blocks = parseMarkdown(input.body);
	const subject = input.test ? `[TEST] ${input.subject}` : input.subject;
	const signature = [input.signer, brand.signature].filter(Boolean).join('\n');
	const signatureHtml = signature
		.split('\n')
		.map((line) => escapeHtml(line))
		.join('<br>');
	const identity = [brand.name, [brand.address, brand.phone].filter(Boolean).join(' · ')].filter(
		Boolean
	);
	const logo = brand.logoUrl
		? `<img src="${escapeHtml(brand.logoUrl)}" alt="" width="48" height="48" style="vertical-align:middle;border:0;margin-right:12px">`
		: '';
	const unsubscribeNote = input.test
		? 'Ceci est un test : le lien de désinscription ne désinscrit personne.'
		: `Vous recevez ce message car vous êtes adhérent ou client de ${brand.name}.`;
	const body = blocks.map((block) => blockHtml(block, brand)).join('\n');
	const html = `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${escapeHtml(subject)}</title>${darkStyle}</head>
<body class="page" style="margin:0;padding:0;background:#f0f4f8;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(input.preview)}</div>
<table class="page" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f0f4f8"><tr><td align="center" style="padding:16px 8px">
<table class="card" role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:8px">
<tr><td style="background:${brand.color};padding:20px 24px;border-radius:8px 8px 0 0;color:#ffffff;font-size:22px;font-weight:bold">${logo}${escapeHtml(brand.name)}</td></tr>
<tr><td style="background:${brand.accent};height:4px;line-height:4px;font-size:0">&nbsp;</td></tr>
<tr><td style="padding:24px">
<p class="tx" style="margin:0 0 16px;font-size:16px;line-height:1.6;color:${text}">${escapeHtml(input.greeting)}</p>
${body}
<p class="tx" style="margin:24px 0 0;font-size:16px;line-height:1.6;color:${text}">${signatureHtml}</p>
</td></tr>
<tr><td class="mu ln" style="padding:16px 24px 24px;border-top:1px solid #d9e2ec;font-size:13px;line-height:1.5;color:${muted}">
<p style="margin:0 0 8px">${escapeHtml(unsubscribeNote)}</p>
<p style="margin:0 0 8px">${identity.map((line) => escapeHtml(line)).join('<br>')}</p>
<p style="margin:0"><a class="mu" href="${escapeHtml(input.unsubscribeUrl)}" style="color:${muted};text-decoration:underline">Se désinscrire de toutes nos communications</a>${input.privacyUrl ? ` · <a class="mu" href="${escapeHtml(input.privacyUrl)}" style="color:${muted};text-decoration:underline">Confidentialité</a>` : ''}</p>
</td></tr></table></td></tr></table></body></html>`;
	const plain = [
		input.greeting,
		blocksText(blocks),
		signature,
		'----',
		unsubscribeNote,
		identity.join('\n'),
		`Se désinscrire de toutes nos communications : ${input.unsubscribeUrl}`
	]
		.filter(Boolean)
		.join('\n\n');

	const problems: string[] = [];
	if (!input.subject.trim()) problems.push('L’objet est vide.');
	else {
		if (input.subject.length > 78)
			problems.push(`L’objet est long (${input.subject.length} caractères) : il sera coupé.`);
		const letters = input.subject.replace(/[^A-Za-zÀ-ÿ]/g, '');
		if (letters.length > 8 && letters === letters.toUpperCase())
			problems.push(
				'L’objet est tout en majuscules : il risque d’être pris pour un message indésirable.'
			);
	}
	if (!input.body.trim()) problems.push('Le message est vide.');
	for (const link of linksOf(blocks)) {
		if (link.image && !link.alt)
			problems.push(`Une image n’a pas de texte alternatif : ${link.href}`);
		if (/^http:\/\//i.test(link.href))
			problems.push(`Ce lien n’est pas sécurisé (http) : ${link.href}`);
	}
	if (new TextEncoder().encode(html).length > 100_000)
		problems.push('Le message dépasse 100 Ko : Gmail le couperait.');
	return { html, text: plain, problems, subject };
}

/** A short fingerprint of what is written, to know whether a message changed since its test */
export function contentHash(parts: string[]) {
	let h = 5381;
	for (const char of parts.join('\u0001')) h = ((h * 33) ^ char.charCodeAt(0)) >>> 0;
	return h.toString(36);
}
