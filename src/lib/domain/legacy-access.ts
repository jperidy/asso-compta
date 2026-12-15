export type Level = 'none' | 'read' | 'write';

export interface Area {
	id: string;
	label: string;
	/** Pages that belong to the area, by prefix */
	paths: string[];
}

/** What a user can be given or refused, one entry per menu; settings are always for administrators */
export const areas: Area[] = [
	{ id: 'depenses', label: 'Dépenses', paths: ['/depenses'] },
	{ id: 'ventes', label: 'Devis et factures clients', paths: ['/ventes'] },
	{ id: 'recettes', label: 'Autres recettes', paths: ['/operations'] },
	{ id: 'comptoir', label: 'Caisse enregistreuse', paths: ['/comptoir'] },
	{ id: 'banque', label: 'Banque', paths: ['/banque'] },
	{ id: 'caisse', label: 'Caisse', paths: ['/caisse'] },
	{ id: 'emprunts', label: 'Emprunts', paths: ['/emprunts'] },
	{ id: 'budget', label: 'Budget', paths: ['/budget'] },
	{ id: 'comptabilite', label: 'Comptabilité et exports', paths: ['/exports'] },
	{ id: 'archives', label: 'Archives', paths: ['/archives'] },
	{ id: 'contacts', label: 'Contacts', paths: ['/contacts'] },
	{ id: 'conventions', label: 'Conventions', paths: ['/conventions'] },
	{ id: 'inventaire', label: 'Inventaire', paths: ['/inventaire'] }
];

export const levels: Record<Level, string> = {
	none: 'Aucun accès',
	read: 'Lecture seule',
	write: 'Lecture et saisie'
};

const rank: Record<Level, number> = { none: 0, read: 1, write: 2 };

/** Profiles that may create and change things; the others only read */
export const canWrite = (role?: string) => role === 'ADMIN' || role === 'EDITOR';

/** The most a profile allows, whatever the areas say */
const ceiling = (role: string): Level =>
	canWrite(role) ? 'write' : role === 'VIEWER' || role === 'ACCOUNTANT' ? 'read' : 'none';

const isLevel = (value: string): value is Level => Object.hasOwn(rank, value);

export function parsePermissions(value: string) {
	const found: Record<string, Level> = {};
	for (const part of value.split(',')) {
		const [id, level] = part.trim().split(':');
		if (id && level && isLevel(level) && areas.some((area) => area.id === id)) found[id] = level;
	}
	return found;
}

/** Only the exceptions are kept: an area left at the ceiling of the profile needs no entry */
export function serializePermissions(chosen: Record<string, string>, role: string) {
	const top = ceiling(role);
	return areas
		.flatMap(({ id }) => {
			const level = chosen[id];
			return level && isLevel(level) && rank[level] < rank[top] ? [`${id}:${level}`] : [];
		})
		.join(',');
}

const areaOf = (path: string) =>
	areas.find((area) =>
		area.paths.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))
	);

/** The level of a user on an area: the profile caps what the area grants */
export function levelOn(role: string, permissions: string, areaId: string): Level {
	const top = ceiling(role);
	if (role === 'ADMIN') return top;
	const chosen = parsePermissions(permissions)[areaId] ?? top;
	return rank[chosen] < rank[top] ? chosen : top;
}

const staffPaths = ['/temps', '/profil', '/deconnexion', '/aide'];

/** The level that decides whether a path may be opened; paths outside the areas are always open */
export function levelForPath(role: string, permissions: string, path: string): Level {
	// An employee account opens their working time and the way out, nothing else
	if (role === 'STAFF') {
		return staffPaths.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))
			? 'read'
			: 'none';
	}
	const area = areaOf(path);
	return area ? levelOn(role, permissions, area.id) : ceiling(role);
}

/** Whether a link of the menu or a dashboard task should be shown */
const canSee = (role: string, permissions: string, path: string) =>
	levelForPath(role, permissions, path.split('?')[0]!) !== 'none';

/** The applications fed by each legacy area: an application takes the lowest level of its areas, never more than before */
const areaApps: Record<string, string[]> = {
	depenses: ['depenses'],
	ventes: ['ventes'],
	recettes: ['ventes', 'adhesions'],
	comptoir: ['caisse'],
	banque: ['tresorerie'],
	caisse: ['caisse', 'tresorerie'],
	emprunts: ['tresorerie'],
	budget: ['budget'],
	comptabilite: ['comptabilite'],
	archives: ['comptabilite'],
	contacts: ['partenaires'],
	conventions: ['partenaires'],
	inventaire: ['materiel']
};

export interface LegacyAccount {
	role: string;
	permissions: string;
	timeAccess: string;
	hasEmployee: boolean;
}

const levelNames: Record<Level, string> = { none: 'none', read: 'read', write: 'write' };

/** The per-application access (serialized) that reproduces what a role, its exceptions and its working-time access allowed */
export function legacyAccess({ role, permissions, timeAccess, hasEmployee }: LegacyAccount) {
	const found: Record<string, string> = {};
	const lowest: Record<string, Level> = {};
	for (const area of areas) {
		const level = role === 'STAFF' ? 'none' : levelOn(role, permissions, area.id);
		for (const app of areaApps[area.id] ?? []) {
			const before = lowest[app];
			lowest[app] = before === undefined || rank[level] < rank[before] ? level : before;
		}
	}
	for (const [app, level] of Object.entries(lowest))
		if (level !== 'none') found[app] = levelNames[level];
	if (role === 'ADMIN') found.administration = 'write';
	if (role === 'ADMIN' || timeAccess === 'DIRECTOR') found.equipe = 'write';
	else if (timeAccess === 'BOARD') found.equipe = 'read';
	else if (role === 'STAFF' || hasEmployee) found.equipe = 'limited';
	return Object.entries(found)
		.map(([app, level]) => `${app}:${level}`)
		.join(',');
}
