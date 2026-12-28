/** The applications of the platform: what a person opens from the home page and the top bar */
export interface AppTab {
	href: string;
	label: string;
	/** Other pages, by prefix, on which this tab is the current one */
	also?: string[];
	/** The current one among tabs of the same page when the address does not say which */
	usual?: boolean;
	/** Left out for whoever may open this other page, which leads to it */
	unless?: string;
	/** Offered only to people with full access to the application */
	full?: boolean;
}

/** A part of an application with an access of its own: each has its row in the table of accesses */
export interface AccessArea {
	id: string;
	label: string;
	/** Pages whose access this area decides, by prefix */
	owns: string[];
	/** What the limited access means here; absent when there is none */
	limited?: string;
}

export interface PlatformApp {
	id: string;
	label: string;
	description: string;
	/** Name of an icon of `components/ui/Icon.svelte` */
	icon: string;
	/** Pages that belong to the application, by prefix; the longest prefix wins across applications */
	owns: string[];
	/** What the limited access means here; absent when the application has none */
	limited?: string;
	/** Absent: the application is one area, under its own id */
	areas?: AccessArea[];
	/** Pages of several areas, open to whoever may open one of them; the page shows only what each area allows */
	shared?: string[];
	/** The gesture the application is opened for, offered on all its pages */
	main?: { href: string; label: string };
	/** Takes the access level of another application: no row of its own in the access table */
	levelFrom?: string;
	/** The pages offered as tabs, in order; the first one opens the application */
	tabs: AppTab[];
}

export const platformApps: PlatformApp[] = [
	{
		id: 'depenses',
		limited: 'Proposer une dépense, sans la valider',
		label: 'Dépenses',
		description: 'Factures fournisseurs, notes de frais, justificatifs',
		icon: 'receipt',
		owns: ['/depenses'],
		tabs: [
			{ href: '/depenses', label: 'Factures et frais' },
			{ href: '/depenses/brouillons', label: 'Brouillons' }
		]
	},
	{
		id: 'ventes',
		label: 'Ventes',
		description: 'Caisse, devis, factures clients et autres recettes',
		icon: 'invoice',
		main: { href: '/comptoir', label: 'Ouvrir la caisse' },
		owns: ['/ventes', '/operations', '/comptoir', '/caisse/comptage'],
		areas: [
			{ id: 'ventes', label: 'Ventes : devis et factures', owns: ['/ventes', '/operations'] },
			{
				id: 'caisse',
				label: 'Ventes : caisse',
				limited: 'Encaisser, compter et clôturer, sans modifier les produits ni les prix',
				owns: ['/comptoir', '/caisse/comptage']
			}
		],
		tabs: [
			{ href: '/ventes?type=devis', label: 'Devis' },
			{ href: '/ventes?type=factures', label: 'Factures', usual: true },
			{ href: '/comptoir/journee', label: 'Caisse du jour', also: ['/caisse/comptage'] },
			{ href: '/caisse/comptage', label: 'Comptages', unless: '/comptoir/journee' },
			{ href: '/ventes/produits', label: 'Produits et tarifs', also: ['/comptoir/produits'] },
			{ href: '/operations', label: 'Autres recettes' },
			{ href: '/ventes/chiffre-affaires', label: 'Chiffre d’affaires' }
		]
	},
	{
		id: 'contacts',
		label: 'Contacts',
		description: 'Adhérents, clients, fournisseurs, partenaires et conventions',
		icon: 'users',
		owns: [
			'/repertoire',
			'/adherents',
			'/operations/cotisations',
			'/operations/recus',
			'/contacts',
			'/conventions'
		],
		shared: ['/repertoire'],
		areas: [
			{
				id: 'adhesions',
				label: 'Contacts : personnes et adhésions',
				limited: 'Ajouter et corriger, sans supprimer',
				owns: ['/adherents', '/operations/cotisations', '/operations/recus']
			},
			{
				id: 'partenaires',
				label: 'Contacts : fournisseurs, clients et conventions',
				limited: 'Ajouter et corriger un contact, sans supprimer',
				owns: ['/contacts', '/conventions']
			}
		],
		tabs: [
			{ href: '/repertoire', label: 'Contacts', also: ['/adherents', '/contacts'] },
			{ href: '/operations/cotisations', label: 'Cotisations' },
			{ href: '/operations/recus', label: 'Reçus fiscaux' },
			{ href: '/conventions', label: 'Conventions' }
		]
	},
	{
		id: 'tresorerie',
		label: 'Trésorerie',
		description: 'Banque, espèces et chèques, virements, emprunts',
		icon: 'bank',
		owns: ['/banque', '/caisse', '/emprunts'],
		tabs: [
			{ href: '/banque', label: 'Banque' },
			{ href: '/banque/operations?etat=a-traiter', label: 'À traiter' },
			{ href: '/banque/encaissements', label: 'Encaissements' },
			{ href: '/caisse', label: 'Espèces et chèques' },
			{ href: '/banque/virements', label: 'Virements' },
			{ href: '/banque/regles', label: 'Règles' },
			{ href: '/emprunts', label: 'Emprunts' }
		]
	},
	{
		id: 'budget',
		label: 'Budget',
		description: 'Prévisionnel, trésorerie prévue, financeurs',
		icon: 'chart',
		owns: ['/budget'],
		tabs: [
			{ href: '/budget', label: 'Budget' },
			{ href: '/budget/tresorerie', label: 'Trésorerie prévue' },
			{ href: '/budget/reste-prevu', label: 'Reste prévu' },
			{ href: '/budget/detail', label: 'Détail et saisie' },
			{ href: '/budget/hypotheses', label: 'Hypothèses' },
			{ href: '/budget/financeurs', label: 'Financeurs' },
			{ href: '/budget/investissements', label: 'Investissements' },
			{ href: '/budget/versions', label: 'Versions' }
		]
	},
	{
		id: 'comptabilite',
		label: 'Comptabilité',
		description: 'Exports, écritures diverses, clôture, archives',
		icon: 'book',
		owns: ['/exports', '/archives'],
		tabs: [
			{ href: '/exports', label: 'Exports' },
			{ href: '/exports/od', label: 'Écritures diverses' },
			{ href: '/exports/regularisations', label: 'Régularisations' },
			{ href: '/exports/subventions', label: 'Subventions' },
			{ href: '/exports/cloture', label: 'Clôture' },
			{ href: '/archives', label: 'Archives' }
		]
	},
	{
		id: 'materiel',
		limited: 'Compléter les fiches et marquer une tâche faite, sans créer ni supprimer',
		label: 'Matériel',
		description: 'Inventaire, maintenances, valeurs',
		icon: 'box',
		owns: ['/inventaire'],
		tabs: [
			{ href: '/inventaire', label: 'Inventaire' },
			{ href: '/inventaire/graphe', label: 'Graphe' },
			{ href: '/inventaire/maintenances', label: 'Maintenances' },
			{ href: '/inventaire/signalements', label: 'Signalements' },
			{ href: '/inventaire/valeurs', label: 'Valeurs' },
			{ href: '/inventaire/affectations', label: 'Coûts rattachés' },
			{ href: '/inventaire/couts', label: 'Coûts par exercice' },
			{ href: '/inventaire/classement', label: 'Classement' }
		]
	},
	{
		id: 'equipe',
		label: 'Équipe',
		description: 'Actions, projets et agendas, temps de travail',
		icon: 'users',
		owns: ['/temps', '/actions'],
		areas: [
			{
				id: 'equipe',
				label: 'Équipe : temps de travail',
				limited: 'Saisir ses propres heures seulement',
				owns: ['/temps']
			},
			{
				id: 'actions',
				label: 'Équipe : actions et projets',
				limited: 'Créer et faire avancer ses propres actions, sans en confier aux autres',
				owns: ['/actions']
			}
		],
		tabs: [
			{ href: '/actions', label: 'Mon agenda' },
			{ href: '/actions/agenda', label: 'Agenda' },
			{ href: '/actions/planning', label: 'Agenda et temps' },
			{
				href: '/actions/pilotage',
				label: 'Pilotage',
				also: ['/actions/fiche', '/actions/nouvelle', '/actions/sans-compte']
			},
			{ href: '/actions/projets', label: 'Projets' },
			{ href: '/temps', label: 'Temps de travail' },
			{ href: '/temps/paie', label: 'Paie', full: true },
			{
				href: '/temps/personnes',
				label: 'Personnes',
				full: true,
				also: ['/actions/personnes']
			}
		]
	},
	{
		id: 'mes-heures',
		levelFrom: 'equipe',
		label: 'Mes heures',
		description: 'Saisir mon temps du jour, voir le prévu et ce qui reste à faire',
		icon: 'calendar',
		owns: ['/mes-heures'],
		tabs: [
			{ href: '/mes-heures', label: 'Aujourd’hui' },
			{ href: '/mes-heures/calendrier?vue=semaine', label: 'Semaine' },
			{ href: '/mes-heures/calendrier?vue=mois', label: 'Mois' }
		]
	},
	{
		id: 'communication',
		label: 'Communication',
		description: 'Écrire à une liste ou à une audience, suivre les envois',
		icon: 'mail',
		owns: ['/communication'],
		tabs: [
			{ href: '/communication', label: 'Envois' },
			{ href: '/communication/listes', label: 'Listes de diffusion' },
			{ href: '/communication/audiences', label: 'Audiences' },
			{ href: '/communication/adresses', label: 'Adresses' }
		]
	},
	{
		id: 'administration',
		label: 'Administration',
		description: 'Utilisateurs, modules, sauvegardes, mise à jour',
		icon: 'settings',
		owns: ['/reglages'],
		tabs: [{ href: '/reglages', label: 'Réglages' }]
	}
];

const pathOf = (href: string) => href.split('?')[0]!;
const within = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

/** The entry whose longest prefix matches the path */
function ownerOf<Owner extends { owns: string[] }>(owners: Owner[], path: string) {
	const clean = pathOf(path);
	let best: { owner: Owner; length: number } | undefined;
	for (const owner of owners) {
		for (const prefix of owner.owns) {
			if (within(clean, prefix) && (!best || prefix.length > best.length)) {
				best = { owner, length: prefix.length };
			}
		}
	}
	return best?.owner;
}

/** The application a page belongs to: the one with the longest matching prefix; none for the aide, profil... */
export const appOf = (path: string): PlatformApp | undefined => ownerOf(platformApps, path);

/** The rows of the table of accesses: the applications, or their areas when they have several */
export const accessAreas: AccessArea[] = platformApps
	.filter((app) => !app.levelFrom)
	.flatMap((app) => app.areas ?? [app]);

/** The areas that decide the access of a page: one, several for a shared page, none outside the applications */
export function areasOf(path: string): string[] {
	const app = appOf(path);
	if (!app) return [];
	if (app.levelFrom) return [app.levelFrom];
	if (!app.areas) return [app.id];
	if (app.shared?.some((prefix) => within(pathOf(path), prefix))) return app.areas.map((a) => a.id);
	return [ownerOf(app.areas, path)!.id];
}

export const appById = (id: string) => platformApps.find((app) => app.id === id);

export interface OpenApp extends PlatformApp {
	/** Where a click on the application leads: its first tab a person may open */
	home: string;
}

/**
 * The applications a person may open, with only the tabs they may open.
 * `allowed` tells whether a page may be opened (access and enabled modules); one tab is enough to show an application.
 */
export function openApps(allowed: (href: string) => boolean): OpenApp[] {
	return platformApps.flatMap((app) => {
		const tabs = app.tabs.filter(
			(tab) => allowed(tab.href) && !(tab.unless && allowed(tab.unless))
		);
		return tabs.length ? [{ ...app, tabs, home: tabs[0]!.href }] : [];
	});
}

const queryMatches = (href: string, search: string) => {
	const wanted = new URLSearchParams(href.split('?')[1] ?? '');
	const found = new URLSearchParams(search);
	return [...wanted].every(([key, value]) => found.get(key) === value);
};

/** The tab to highlight for a page: the longest matching path, then the one whose query is present */
export function currentTab(tabs: AppTab[], path: string, search = '') {
	const matched = tabs.map((tab) => ({
		tab,
		length: Math.max(
			0,
			...[pathOf(tab.href), ...(tab.also ?? [])]
				.filter((prefix) => within(path, prefix))
				.map((prefix) => prefix.length)
		)
	}));
	const longest = Math.max(1, ...matched.map(({ length }) => length));
	const pool = matched.filter(({ length }) => length === longest).map(({ tab }) => tab);
	return (
		pool.find((tab) => queryMatches(tab.href, search)) ?? pool.find((tab) => tab.usual) ?? pool[0]
	);
}
