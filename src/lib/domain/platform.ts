import { appOf, openApps, type OpenApp } from './apps';
import { isEnabled } from './modules';
import { canSee, levelForPath, type Level } from './permissions';

export interface PlatformUser {
	role: string;
	permissions: string;
}

export interface PlatformContext {
	disabledModules: string[];
	hasArchives: boolean;
	worktime: boolean;
}

/** Whether a link of an application may be shown to this person */
export function canOpen(user: PlatformUser | null, context: PlatformContext, href: string) {
	const path = href.split('?')[0]!;
	if (!isEnabled(path, context.disabledModules)) return false;
	if (path === '/archives' && !context.hasArchives) return false;
	if (path === '/temps' && !context.worktime) return false;
	if (path.startsWith('/reglages')) return user?.role === 'ADMIN';
	return user ? canSee(user.role, user.permissions, path) : false;
}

export const appsOf = (user: PlatformUser | null, context: PlatformContext): OpenApp[] =>
	openApps((href) => canOpen(user, context, href));

/** What waits in each application: the counters of the menu entries added up by application */
export function countersByApp(counters: Record<string, number>) {
	const found: Record<string, number> = {};
	for (const [href, count] of Object.entries(counters)) {
		const app = appOf(href);
		if (app && count) found[app.id] = (found[app.id] ?? 0) + count;
	}
	return found;
}

export interface Shortcut {
	href: string;
	label: string;
	/** Level needed on the page for the shortcut to be offered */
	needs: Level;
}

/** The gestures people start the day with, in the order they are offered */
export const shortcuts: Shortcut[] = [
	{ href: '/comptoir', label: 'Encaisser une vente', needs: 'write' },
	{ href: '/temps', label: 'Saisir mes heures', needs: 'read' },
	{ href: '/depenses/nouvelle', label: 'Ajouter une dépense', needs: 'write' },
	{ href: '/ventes/nouveau?type=factures', label: 'Créer une facture client', needs: 'write' },
	{ href: '/ventes/nouveau?type=devis', label: 'Créer un devis', needs: 'write' },
	{ href: '/banque/importer', label: 'Importer un relevé', needs: 'write' }
];

/** Shortcuts the person may follow; only the staff account keeps the hours one, as it is their whole use */
export function shortcutsFor(user: PlatformUser | null, context: PlatformContext) {
	if (!user) return [];
	return shortcuts.filter((shortcut) => {
		if (!canOpen(user, context, shortcut.href)) return false;
		const level = levelForPath(user.role, user.permissions, shortcut.href.split('?')[0]!);
		if (level !== 'write' && shortcut.needs === 'write') return false;
		return shortcut.href !== '/temps' || user.role === 'STAFF';
	});
}
