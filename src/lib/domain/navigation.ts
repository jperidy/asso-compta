/** The page a task was started from: the dashboard, or a filtered list */
export const originParam = 'origine';

/** A path of this application. Anything else, an address elsewhere included, is refused */
export function localPath(value: unknown): string | null {
	return typeof value === 'string' && /^\/(?![/\\])\S*$/.test(value) ? value : null;
}

export function withOrigin(href: string, origin: string | null) {
	if (!origin) return href;
	return `${href}${href.includes('?') ? '&' : '?'}${originParam}=${encodeURIComponent(origin)}`;
}

export const originLabel = (origin: string) =>
	origin === '/'
		? 'Accueil'
		: origin.startsWith('/depenses')
			? 'Dépenses'
			: origin.startsWith('/inventaire/graphe')
				? 'Graphe'
				: 'Liste';
