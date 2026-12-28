import { isEnabled } from '#lib/domain/modules';
import { isAdmin, levelForPath, levelOnApp } from '#lib/domain/permissions';

export type Access = 'public' | 'read' | 'write' | 'admin';

/** Cost estimates rest on staff costs: whoever has the complete access to the sales, never less */
export const canEstimateCosts = (user?: { access: string } | null) =>
	levelOnApp(user?.access, 'ventes') === 'write';

/** Pages which are nothing but a form: a read-only profile has no use for them */
const formPages = [
	/^\/comptoir\/produits\/(nouveau|\d+)$/,
	/^\/inventaire\/maintenances\/nouvelle$/,
	/^\/inventaire\/\d+\/journal\/\d+\/faite$/,
	/^\/inventaire\/(nouveau|etiquettes|factures|valeurs\/(nouvelle|\d+))$/,
	/^\/inventaire\/groupe\/\w+\/associer$/,
	/^\/inventaire\/graphe\/reorganiser$/,
	/^\/inventaire\/valeurs\/rapprochement$/,
	/^\/inventaire\/\d+\/(modifier|photo|documents|rattacher|journal\/\w+)$/,
	/^\/inventaire\/ensembles\/(nouveau|\d+\/(modifier|membres))$/,
	/^\/inventaire\/affectations\/(nouvelle|\d+\/(modifier|repartition))$/,
	/^\/inventaire\/classement\/(categorie|parc)\/\w+$/,
	/^\/depenses\/\d+\/(modifier|ventilation|paiement|abandon|annuler|banque|justificatifs)$/,
	/^\/depenses\/brouillons\/\d+\/refuser$/,
	/^\/ventes\/\d+\/(reglement|acompte|prix|fichiers|classement|avoir)$/,
	/^\/conventions\/\d+\/solder$/,
	/^\/operations\/recus\/\d+$/,
	/^\/operations\/recus\/\d+\/generer$/,
	/^\/banque\/operations\/\d+\/subvention$/,
	/^\/exports\/subventions\/(nouvelle|\d+\/(modifier|supprimer|versements|materiel))$/,
	/^\/exports\/od\/(nouvelle|\d+\/justificatifs)$/,
	/^\/operations\/cotisations\/nouvelle$/,
	/^\/exports\/validation$/,
	/^\/emprunts\/(nouveau|\d+\/(modifier|supprimer|echeances|deblocages))$/,
	/^\/contacts\/\d+\/modifier$/,
	/^\/repertoire\/(nouveau|doublons)$/,
	/^\/adherents\/(nouveau|regles|\d+\/(modifier|titre|foyer|separer))$/,
	/^\/communication\/(audiences\/(nouvelle|\d+\/modifier)|listes\/(nouvelle|\d+\/(ajouter|modifier))|adresses\/(marquer|desinscrire|\d+\/(modifier|reinscrire))|\d+\/(public|message|test|ajout|envoyer))$/,
	/^\/budget\/(investissements|financeurs|hypotheses)\/(nouveau|\d+)$/,
	/^\/budget\/hypotheses\/calculs\/nouveau$/,
	/^\/budget\/versions\/valider$/,
	/^\/budget\/activites\/(comptes|budget)$/,
	/^\/budget\/reste$/,
	/^\/operations\/(recette|mouvement|\d+)$/,
	/^\/budget\/postes\/(nouveau|\d+)$/,
	/^\/banque\/(importer|comptes|virements)$/,
	/^\/actions\/(nouvelle|fiche\/\d+\/\w+|personnes(\/.+)?|planning\/reserver)$/,
	/^\/actions\/projets\/(nouveau|\d+\/\w+)$/
];

interface LimitedRule {
	path: RegExp;
	/** Named actions of the page allowed on a write; all of them when absent */
	actions?: string[];
}

/** What a person with the limited access may write: the till and the counting, drafts, filling in records, contacts */
const limitedWrites: LimitedRule[] = [
	{ path: /^\/comptoir(\/journee)?$/ },
	{ path: /^\/caisse\/comptage$/ },
	{ path: /^\/depenses\/nouvelle$/, actions: ['draft', 'discard'] },
	{ path: /^\/depenses\/brouillons$/, actions: ['submit'] },
	{ path: /^\/inventaire\/completer$/ },
	{ path: /^\/inventaire\/signalements$/ },
	{ path: /^\/inventaire\/\d+\/journal\/\d+\/faite$/ },
	{ path: /^\/operations\/cotisations\/nouvelle$/ },
	{ path: /^\/contacts\/\d+\/modifier$/ },
	{ path: /^\/repertoire\/nouveau$/ },
	{ path: /^\/adherents\/(nouveau|\d+\/(modifier|titre|foyer))$/ },
	{ path: /^\/adherents\/\d+$/, actions: ['benefactor', 'leave'] },
	// Which action or event they may change is decided by the service
	{ path: /^\/actions$/ },
	{ path: /^\/actions\/(nouvelle|fiche\/\d+(\/\w+)?|planning(\/reserver)?|resume)$/ },
	{ path: /^\/actions\/projets\/\d+\/clore$/ }
];

/** The action of a form post: `?/name` in the address, `default` otherwise */
const actionOf = (search: string) => /^\?\/(\w+)/.exec(search)?.[1] ?? 'default';

export function limitedAllows(path: string, method = 'GET', search = '') {
	const rule = limitedWrites.find((entry) => entry.path.test(path));
	if (!rule) return false;
	if (!rule.actions || method === 'GET' || method === 'HEAD') return true;
	return rule.actions.includes(actionOf(search));
}

export function requiredAccess(path: string, method: string): Access {
	const open = ['/connexion', '/installation', '/mot-de-passe-oublie'];
	if (open.includes(path) || path.startsWith('/mot-de-passe/')) return 'public';
	// The page behind the QR code of an item: anyone who holds the label may report a problem
	if (/^\/m\/[\w-]{8}$/.test(path)) return 'public';
	// A scheduled task of the host, which has no session: it presents its own secret
	if (path === '/rappels/soir' || path === '/rappels/courriels') return 'public';
	// The link of a message, opened by anyone who received it, and the logo it shows
	if (/^\/desinscription\/[\w-]+$/.test(path) || path === '/communication/logo') return 'public';
	if (path.startsWith('/reglages') || path === '/bienvenue') return 'admin';
	// Who may change what is decided per employee, by the working time service
	if (/^\/(temps|mes-heures)(\/|$)/.test(path)) return 'read';
	// Taking sales over writes the books in bulk
	if (path === '/ventes/import') return 'admin';
	if (path === '/adherents/importer') return 'admin';
	if (path === '/inventaire/import') return 'admin';
	if (path === '/budget/historique/importer') return 'admin';
	if (formPages.some((page) => page.test(path))) return 'write';
	// Refusing the weekly summary only concerns oneself
	if (path === '/actions/resume') return 'read';
	if (path === '/profil' || path === '/deconnexion' || method === 'GET' || method === 'HEAD')
		return 'read';
	return 'write';
}

/** Whether a link of the manual leads somewhere the reader is let in, and can act if it says so */
export function canFollow(
	user: { access: string },
	disabled: string[],
	{ href, write }: { href: string; write?: boolean }
) {
	const path = href.split('?')[0]!;
	const required = requiredAccess(path, 'GET');
	const needed = write && required !== 'admin' ? 'write' : required;
	if (!isEnabled(path, disabled)) return false;
	if (needed === 'admin') return isAdmin(user);
	const level = levelForPath(user.access, path);
	if (needed === 'write') return level === 'write' || (level === 'limited' && limitedAllows(path));
	return level !== 'none';
}
