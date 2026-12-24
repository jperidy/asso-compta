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
		: /^\/depenses\/\d/.test(origin)
			? 'Dépense'
			: origin.startsWith('/depenses')
				? 'Dépenses'
				: /^\/inventaire\/affectations\/\d/.test(origin)
					? 'Coût rattaché'
					: origin.startsWith('/inventaire/affectations')
						? 'Coûts rattachés'
						: origin.startsWith('/inventaire/graphe')
							? 'Graphe'
							: /^\/inventaire\/\d/.test(origin)
								? 'Fiche'
								: 'Liste';
