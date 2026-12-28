import { appOf, openApps, type OpenApp } from './apps';
import { isEnabled } from './modules';
import { canSee, levelForPath, rank, type Level } from './permissions';

export interface PlatformUser {
	access: string;
}

export interface PlatformContext {
	disabledModules: string[];
	hasArchives: boolean;
	worktime: boolean;
	/** The person has a working-time record of their own */
	ownTime?: boolean;
}

/** Whether a link of an application may be shown to this person */
export function canOpen(user: PlatformUser | null, context: PlatformContext, href: string) {
	const path = href.split('?')[0]!;
	if (!isEnabled(path, context.disabledModules)) return false;
	if (path === '/archives' && !context.hasArchives) return false;
	if (
		['/temps', '/temps/paie', '/temps/personnes'].includes(path) &&
		(!context.worktime || (user && levelForPath(user.access, path) === 'limited'))
	) {
		return false;
	}
	if (path === '/mes-heures' || path.startsWith('/mes-heures/')) {
		if (!(context.ownTime ?? context.worktime)) return false;
	}
	return user ? canSee(user.access, path) : false;
}

/** The main gesture of an application, for whoever may do it */
export const mainOf = (
	app: OpenApp | undefined,
	user: PlatformUser | null,
	context: PlatformContext
) =>
	app?.main &&
	user &&
	canOpen(user, context, app.main.href) &&
	rank[levelForPath(user.access, app.main.href)] >= rank.limited
		? app.main
		: undefined;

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
	{ href: '/comptoir', label: 'Ouvrir la caisse', needs: 'limited' },
	{ href: '/mes-heures', label: 'Saisir mes heures', needs: 'read' },
	{ href: '/depenses/nouvelle', label: 'Ajouter une dépense', needs: 'write' },
	{ href: '/ventes/nouveau?type=factures', label: 'Créer une facture client', needs: 'write' },
	{ href: '/ventes/nouveau?type=devis', label: 'Créer un devis', needs: 'write' },
	{ href: '/banque/importer', label: 'Importer un relevé', needs: 'write' }
];

/** Shortcuts the person may follow; the hours one only for those who enter their own hours */
export function shortcutsFor(user: PlatformUser | null, context: PlatformContext) {
	if (!user) return [];
	return shortcuts.filter((shortcut) => {
		if (!canOpen(user, context, shortcut.href)) return false;
		return rank[levelForPath(user.access, shortcut.href.split('?')[0]!)] >= rank[shortcut.needs];
	});
}
