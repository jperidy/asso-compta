/** The applications of the platform: what a person opens from the home page and the top bar */
export interface AppTab {
	href: string;
	label: string;
	/** Offered only to people with full access to the application */
	full?: boolean;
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
	/** Takes the access level of another application: no row of its own in the access table */
	levelFrom?: string;
	/** The pages offered as tabs, in order; the first one opens the application */
	tabs: AppTab[];
}

export const platformApps: PlatformApp[] = [
	{
		id: 'caisse',
		limited: 'Encaisser, compter et clôturer, sans modifier les produits ni les prix',
		label: 'Vente au comptoir',
		description: 'Vendre au comptoir, clôturer la journée, compter les espèces',
		icon: 'wallet',
		owns: ['/comptoir', '/caisse/comptage'],
		tabs: [
			{ href: '/comptoir', label: 'Encaisser' },
			{ href: '/comptoir/journee', label: 'Journée' },
			{ href: '/caisse/comptage', label: 'Comptages' },
			{ href: '/comptoir/produits', label: 'Produits', full: true }
		]
	},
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
		description: 'Devis, factures clients, autres recettes',
		icon: 'invoice',
		owns: ['/ventes', '/operations'],
		tabs: [
			{ href: '/ventes?type=devis', label: 'Devis' },
			{ href: '/ventes?type=factures', label: 'Factures' },
			{ href: '/ventes/produits', label: 'Produits et tarifs' },
			{ href: '/operations', label: 'Autres recettes' },
			{ href: '/ventes/chiffre-affaires', label: 'Chiffre d’affaires' }
		]
	},
	{
		id: 'adhesions',
		limited: 'Ajouter et corriger, sans supprimer',
		label: 'Adhésions',
		description: 'Adhérents, cotisations et reçus fiscaux',
		icon: 'card',
		owns: ['/adherents', '/operations/cotisations', '/operations/recus'],
		tabs: [
			{ href: '/adherents', label: 'Adhérents' },
			{ href: '/operations/cotisations', label: 'Cotisations' },
			{ href: '/operations/recus', label: 'Reçus fiscaux' }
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
		limited: 'Saisir ses propres heures seulement',
		label: 'Équipe',
		description: 'Planning annuel de l’équipe, retards de saisie, contrats',
		icon: 'users',
		owns: ['/temps'],
		tabs: [{ href: '/temps', label: 'Planning de l’équipe' }]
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
		description: 'Écrire aux adhérents et aux clients, choisir à qui, suivre les envois',
		icon: 'mail',
		owns: ['/communication'],
		tabs: [
			{ href: '/communication', label: 'Envois' },
			{ href: '/communication/audiences', label: 'Audiences' },
			{ href: '/communication/adresses', label: 'Adresses' }
		]
	},
	{
		id: 'partenaires',
		limited: 'Ajouter et corriger un contact, sans supprimer',
		label: 'Partenaires',
		description: 'Contacts, conventions et subventions',
		icon: 'users',
		owns: ['/contacts', '/conventions'],
		tabs: [
			{ href: '/contacts', label: 'Contacts' },
			{ href: '/conventions', label: 'Conventions' }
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

/** The application a page belongs to: the one with the longest matching prefix; none for the aide, profil... */
export function appOf(path: string): PlatformApp | undefined {
	const clean = pathOf(path);
	let best: { app: PlatformApp; length: number } | undefined;
	for (const app of platformApps) {
		for (const prefix of app.owns) {
			if (within(clean, prefix) && (!best || prefix.length > best.length)) {
				best = { app, length: prefix.length };
			}
		}
	}
	return best?.app;
}

/** The applications that have a row in the table of accesses */
export const accessApps = platformApps.filter((app) => !app.levelFrom);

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
		const tabs = app.tabs.filter((tab) => allowed(tab.href));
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
	const candidates = tabs.filter((tab) => within(path, pathOf(tab.href)));
	const longest = Math.max(0, ...candidates.map((tab) => pathOf(tab.href).length));
	const pool = candidates.filter((tab) => pathOf(tab.href).length === longest);
	return pool.find((tab) => queryMatches(tab.href, search)) ?? pool[0];
}
