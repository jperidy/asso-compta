export type Access = 'public' | 'read' | 'write' | 'admin';

export function requiredAccess(path: string, method: string): Access {
	const open = ['/connexion', '/installation', '/mot-de-passe-oublie'];
	if (open.includes(path) || path.startsWith('/mot-de-passe/')) return 'public';
	if (path.startsWith('/reglages') || path === '/bienvenue') return 'admin';
	if (path === '/deconnexion' || method === 'GET' || method === 'HEAD') return 'read';
	return 'write';
}
