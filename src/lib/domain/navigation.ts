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

/** Back to choosing the public of a message, with what was just created ticked */
export function withChoice(origin: string | null, name: 'liste' | 'audience', id: number) {
	if (!origin || !/^\/communication\/\d+\/public\b/.test(origin)) return origin;
	return `${origin}${origin.includes('?') ? '&' : '?'}${name}=${id}`;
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
								: /^\/banque\/operations\/\d/.test(origin)
									? 'Opération bancaire'
									: /^\/exports\/subventions\/\d/.test(origin)
										? 'Subvention'
										: 'Liste';
