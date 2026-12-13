import { isEnabled } from '#lib/domain/modules';
import { canWrite, levelForPath } from '#lib/domain/permissions';

export type Access = 'public' | 'read' | 'write' | 'admin';

/** Cost estimates rest on staff costs: whoever prepares quotes, never a read-only profile */
export const canEstimateCosts = (role?: string) => role === 'ADMIN' || role === 'EDITOR';

/** Pages which are nothing but a form: a read-only profile has no use for them */
const formPages = [
	/^\/comptoir\/produits\/(nouveau|\d+)$/,
	/^\/inventaire\/maintenances\/nouvelle$/,
	/^\/inventaire\/\d+\/journal\/\d+\/faite$/,
	/^\/inventaire\/(nouveau|factures|valeurs\/(nouvelle|\d+))$/,
	/^\/inventaire\/\d+\/(modifier|photo|documents|rattacher|elements|journal\/\w+)$/,
	/^\/inventaire\/classement\/(categorie|flotte)\/\w+$/,
	/^\/depenses\/\d+\/(modifier|ventilation|paiement|abandon|banque|justificatifs)$/,
	/^\/depenses\/brouillons\/\d+\/refuser$/,
	/^\/ventes\/\d+\/(reglement|acompte|prix|fichiers|classement)$/,
	/^\/conventions\/\d+\/solder$/,
	/^\/operations\/recus\/\d+$/,
	/^\/operations\/recus\/\d+\/generer$/,
	/^\/exports\/subventions\/nouvelle$/,
	/^\/exports\/od\/(nouvelle|\d+\/justificatifs)$/,
	/^\/operations\/cotisations\/nouvelle$/,
	/^\/exports\/validation$/,
	/^\/emprunts\/(nouveau|\d+\/(modifier|echeances|deblocages))$/,
	/^\/contacts\/\d+\/modifier$/,
	/^\/budget\/(investissements|financeurs|hypotheses)\/(nouveau|\d+)$/,
	/^\/budget\/hypotheses\/calculs\/nouveau$/,
	/^\/budget\/versions\/valider$/,
	/^\/budget\/activites\/(comptes|budget)$/,
	/^\/budget\/reste$/,
	/^\/operations\/(recette|mouvement|\d+)$/,
	/^\/budget\/postes\/(nouveau|\d+)$/,
	/^\/banque\/(importer|comptes|virements)$/
];

export function requiredAccess(path: string, method: string): Access {
	const open = ['/connexion', '/installation', '/mot-de-passe-oublie'];
	if (open.includes(path) || path.startsWith('/mot-de-passe/')) return 'public';
	if (path.startsWith('/reglages') || path === '/bienvenue') return 'admin';
	// Who may change what is decided per employee, by the working time service
	if (path === '/temps' || path.startsWith('/temps/')) return 'read';
	// Taking sales over writes the books in bulk
	if (path === '/ventes/import') return 'admin';
	if (path === '/inventaire/import') return 'admin';
	if (path === '/budget/historique/importer') return 'admin';
	if (formPages.some((page) => page.test(path))) return 'write';
	if (path === '/profil' || path === '/deconnexion' || method === 'GET' || method === 'HEAD')
		return 'read';
	return 'write';
}

/** Whether a link of the manual leads somewhere the reader is let in, and can act if it says so */
export function canFollow(
	user: { role: string; permissions: string },
	disabled: string[],
	{ href, write }: { href: string; write?: boolean }
) {
	const path = href.split('?')[0]!;
	const required = requiredAccess(path, 'GET');
	const needed = write && required !== 'admin' ? 'write' : required;
	if (!isEnabled(path, disabled)) return false;
	if (needed === 'admin') return user.role === 'ADMIN';
	const level = levelForPath(user.role, user.permissions, path);
	return needed === 'write' ? canWrite(user.role) && level === 'write' : level !== 'none';
}
