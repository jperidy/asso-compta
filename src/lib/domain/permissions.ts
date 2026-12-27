import { accessAreas, appById, areasOf } from './apps';

/** What a person may do in an application: nothing, read, fill in what they were asked for, or everything */
export type Level = 'none' | 'read' | 'limited' | 'write';

export const levels: Record<Level, string> = {
	none: 'Aucun accès',
	read: 'Lecture seule',
	limited: 'Saisie limitée',
	write: 'Complet'
};

export const rank: Record<Level, number> = { none: 0, read: 1, limited: 2, write: 3 };

export type Access = Record<string, Level>;

const isLevel = (value: string): value is Level => Object.hasOwn(rank, value);

/** "caisse:limited,depenses:write" as a table; unknown applications and levels are dropped */
export function parseAccess(value: string | null | undefined): Access {
	const found: Access = {};
	for (const part of (value ?? '').split(',')) {
		const [id, level] = part.trim().split(':');
		if (id && level && isLevel(level) && level !== 'none' && accessAreas.some((a) => a.id === id)) {
			found[id] = level;
		}
	}
	return found;
}

export function serializeAccess(access: Record<string, string>) {
	return accessAreas
		.flatMap(({ id, limited }) => {
			const chosen = access[id];
			// An application with no limited access gives reading instead
			const level = chosen === 'limited' && !limited ? 'read' : chosen;
			return level && isLevel(level) && level !== 'none' ? [`${id}:${level}`] : [];
		})
		.join(',');
}

export function levelOnApp(access: string | null | undefined, appId: string): Level {
	return parseAccess(access)[appById(appId)?.levelFrom ?? appId] ?? 'none';
}

/** The level that decides whether a path may be opened; a page outside the applications (aide, profil) gets the highest level the person has anywhere, and at least reading; a page shared by several areas, the highest of theirs */
export function levelForPath(access: string | null | undefined, path: string): Level {
	const highest = (found: Level[], floor: Level) =>
		found.reduce((best, level) => (rank[level] > rank[best] ? level : best), floor);
	const areas = areasOf(path);
	if (areas.length)
		return highest(
			areas.map((id) => levelOnApp(access, id)),
			'none'
		);
	return highest(Object.values(parseAccess(access)), 'read');
}

export const canSee = (access: string | null | undefined, path: string) =>
	levelForPath(access, path.split('?')[0]!) !== 'none';

/** Whether the person has the complete access on the application of a page */
export const canWrite = (access: string | null | undefined, path: string) =>
	levelForPath(access, path.split('?')[0]!) === 'write';

export const isAdmin = (user?: { access: string } | null) =>
	levelOnApp(user?.access, 'administration') === 'write';

/** The highest level of each application across several tables */
export function mergeAccess(...tables: Access[]): Access {
	const merged: Access = {};
	for (const table of tables) {
		for (const [id, level] of Object.entries(table)) {
			if (rank[level] > rank[merged[id] ?? 'none']) merged[id] = level;
		}
	}
	return merged;
}

export interface AccessTemplate {
	id: string;
	label: string;
	description: string;
	levels: Access;
}

/** Starting points that fill the table of accesses; nothing but the accesses is kept */
export const accessTemplates: AccessTemplate[] = [
	{
		id: 'administrateur',
		label: 'Administrateur',
		description: 'Tout, y compris les réglages',
		levels: Object.fromEntries(accessAreas.map((app) => [app.id, 'write' as Level]))
	},
	{
		id: 'direction',
		label: 'Direction',
		description: 'Tout piloter, justifier les écarts de caisse',
		levels: Object.fromEntries(
			accessAreas
				.filter((app) => app.id !== 'administration')
				.map((app) => [app.id, 'write' as Level])
		)
	},
	{
		id: 'tresorier',
		label: 'Trésorier·ère',
		description: 'Gère l’argent au quotidien',
		levels: {
			caisse: 'write',
			depenses: 'write',
			ventes: 'write',
			adhesions: 'write',
			communication: 'write',
			tresorerie: 'write',
			budget: 'read',
			comptabilite: 'write',
			materiel: 'read',
			equipe: 'read',
			actions: 'limited',
			partenaires: 'write'
		}
	},
	{
		id: 'responsable',
		label: 'Responsable d’activité',
		description: 'Prévoit, planifie, suit le matériel',
		levels: {
			depenses: 'limited',
			ventes: 'read',
			budget: 'write',
			communication: 'write',
			materiel: 'write',
			equipe: 'write',
			actions: 'write',
			partenaires: 'read'
		}
	},
	{
		id: 'accueil',
		label: 'Accueil',
		description: 'Encaisse et renseigne les visiteurs',
		levels: {
			caisse: 'limited',
			ventes: 'read',
			adhesions: 'limited',
			communication: 'read',
			materiel: 'read',
			equipe: 'limited',
			actions: 'limited',
			partenaires: 'limited'
		}
	},
	{
		id: 'salarie',
		label: 'Salarié·e',
		description: 'Saisit ses heures, suit ses actions, complète l’inventaire',
		levels: { materiel: 'limited', equipe: 'limited', actions: 'limited' }
	},
	{
		id: 'cabinet',
		label: 'Cabinet comptable',
		description: 'Consulte et exporte',
		levels: {
			depenses: 'read',
			ventes: 'read',
			adhesions: 'read',
			tresorerie: 'read',
			budget: 'read',
			comptabilite: 'read'
		}
	},
	{
		id: 'lecture',
		label: 'Lecture (bureau, CA)',
		description: 'Consulte tout sauf les heures',
		levels: Object.fromEntries(
			accessAreas
				.filter((app) => !['administration', 'equipe'].includes(app.id))
				.map((app) => [app.id, 'read' as Level])
		)
	}
];
