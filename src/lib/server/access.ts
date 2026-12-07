export type Access = 'public' | 'read' | 'write' | 'admin';

/** Cost estimates rest on staff costs: whoever prepares quotes, never a read-only profile */
export const canEstimateCosts = (role?: string) => role === 'ADMIN' || role === 'EDITOR';

export function requiredAccess(path: string, method: string): Access {
	const open = ['/connexion', '/installation', '/mot-de-passe-oublie'];
	if (open.includes(path) || path.startsWith('/mot-de-passe/')) return 'public';
	if (path.startsWith('/reglages') || path === '/bienvenue') return 'admin';
	// Taking sales over writes the books in bulk
	if (path === '/ventes/import') return 'admin';
	if (path === '/profil' || path === '/deconnexion' || method === 'GET' || method === 'HEAD')
		return 'read';
	return 'write';
}
