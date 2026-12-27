import { describe, expect, it } from 'vitest';
import { levelForPath, levelOnApp, serializeAccess } from '#lib/domain/permissions';
import {
	accessAreas,
	appById,
	appOf,
	areasOf,
	currentTab,
	openApps,
	platformApps
} from '#lib/domain/apps';

describe('platform applications', () => {
	it('has unique identifiers and at least one tab each', () => {
		const ids = platformApps.map((app) => app.id);
		expect(new Set(ids).size).toBe(ids.length);
		for (const app of platformApps) expect(app.tabs.length).toBeGreaterThan(0);
	});

	it('splits the team planning from each person’s own hours, on one access level', () => {
		expect(appOf('/temps/3')?.id).toBe('equipe');
		expect(appOf('/mes-heures/calendrier')?.id).toBe('mes-heures');
		expect(appById('mes-heures')?.levelFrom).toBe('equipe');
		expect(levelOnApp('equipe:limited', 'mes-heures')).toBe('limited');
		expect(levelOnApp('caisse:write', 'mes-heures')).toBe('none');
		expect(accessAreas.some((app) => app.id === 'mes-heures')).toBe(false);
		expect(serializeAccess({ equipe: 'write', 'mes-heures': 'write' })).toBe('equipe:write');
	});

	it('finds the application of a page, the longest prefix winning', () => {
		expect(appOf('/depenses/3/banque')?.id).toBe('depenses');
		expect(appOf('/banque/operations/4')?.id).toBe('tresorerie');
		expect(appOf('/caisse')?.id).toBe('tresorerie');
		expect(appOf('/caisse/controles')?.id).toBe('tresorerie');
		expect(appOf('/caisse/comptage/2/proces-verbal')?.id).toBe('ventes');
		expect(appOf('/operations/recette')?.id).toBe('ventes');
		expect(appOf('/operations/cotisations/nouvelle')?.id).toBe('contacts');
		expect(appOf('/operations/recus/3')?.id).toBe('contacts');
		expect(appOf('/ventes?type=devis')?.id).toBe('ventes');
		expect(appOf('/emprunts/3')?.id).toBe('tresorerie');
		expect(appOf('/archives')?.id).toBe('comptabilite');
		expect(appOf('/reglages/utilisateurs')?.id).toBe('administration');
		expect(appOf('/depensesx')).toBeUndefined();
		expect(appOf('/aide')).toBeUndefined();
		expect(appOf('/profil')).toBeUndefined();
	});

	it('gives every tab to the application that owns its page', () => {
		for (const app of platformApps) {
			for (const tab of app.tabs) expect(appOf(tab.href)?.id).toBe(app.id);
		}
	});

	it('covers every page of the current menu areas', () => {
		for (const path of ['/depenses', '/ventes', '/operations', '/comptoir', '/banque', '/caisse']) {
			expect(appOf(path), path).toBeDefined();
		}
		for (const path of ['/emprunts', '/budget', '/exports', '/archives', '/contacts']) {
			expect(appOf(path), path).toBeDefined();
		}
		for (const path of ['/conventions', '/inventaire', '/temps', '/reglages']) {
			expect(appOf(path), path).toBeDefined();
		}
	});

	it('opens only the applications and tabs a person may open', () => {
		const onlyCash = openApps((href) => href.startsWith('/comptoir'));
		expect(onlyCash.map((app) => app.id)).toEqual(['ventes']);
		expect(onlyCash[0]!.tabs.map((tab) => tab.label)).toEqual(['Caisse du jour']);
		expect(onlyCash[0]!.home).toBe('/comptoir/journee');
		expect(openApps(() => false)).toEqual([]);
		expect(openApps(() => true).map((app) => app.id)).toEqual(platformApps.map((app) => app.id));
		const noCounter = openApps((href) => !href.startsWith('/comptoir'));
		expect(
			noCounter.find((app) => app.id === 'ventes')?.tabs.map((tab) => tab.label)
		).not.toContain('Caisse du jour');
		expect(appById('budget')?.label).toBe('Budget');
	});

	it('keeps an access of its own to each part of a merged application', () => {
		expect(areasOf('/comptoir')).toEqual(['caisse']);
		expect(areasOf('/ventes/3')).toEqual(['ventes']);
		expect(areasOf('/adherents/3')).toEqual(['adhesions']);
		expect(areasOf('/contacts/3')).toEqual(['partenaires']);
		expect(areasOf('/repertoire')).toEqual(['adhesions', 'partenaires']);
		expect(areasOf('/mes-heures')).toEqual(['equipe']);
		expect(areasOf('/aide')).toEqual([]);
		const till = 'caisse:limited';
		expect(levelForPath(till, '/comptoir')).toBe('limited');
		expect(levelForPath(till, '/ventes')).toBe('none');
		// The directory opens with either part, and never opens the other one
		expect(levelForPath('partenaires:read', '/repertoire')).toBe('read');
		expect(levelForPath('partenaires:read', '/adherents/3')).toBe('none');
		expect(levelForPath('partenaires:read,adhesions:write', '/repertoire')).toBe('write');
		expect(levelForPath('depenses:write', '/repertoire')).toBe('none');
	});

	it('gives every page of a divided application to one of its areas', () => {
		for (const app of platformApps) {
			const own = (app.areas ?? []).flatMap((area) => area.owns);
			if (app.areas) expect([...own, ...(app.shared ?? [])].sort()).toEqual([...app.owns].sort());
		}
	});

	it('highlights the tab of the page being read', () => {
		const tabs = appById('ventes')!.tabs;
		expect(currentTab(tabs, '/ventes', '?type=factures')?.label).toBe('Factures');
		expect(currentTab(tabs, '/ventes', '?type=devis')?.label).toBe('Devis');
		expect(currentTab(tabs, '/ventes/12', '')?.label).toBe('Factures');
		expect(currentTab(tabs, '/ventes/produits/3', '')?.label).toBe('Produits et tarifs');
		expect(currentTab(tabs, '/comptoir/produits/3', '')?.label).toBe('Produits et tarifs');
		expect(currentTab(appById('contacts')!.tabs, '/adherents/3')?.label).toBe('Contacts');
		expect(currentTab(tabs, '/operations/mouvement', '')?.label).toBe('Autres recettes');
		const cash = appById('tresorerie')!.tabs;
		expect(currentTab(cash, '/caisse/controles')?.label).toBe('Espèces et chèques');
		expect(currentTab(cash, '/banque/operations/4')?.label).toBe('À traiter');
		expect(currentTab(cash, '/banque')?.label).toBe('Banque');
		expect(currentTab(cash, '/aide')).toBeUndefined();
	});
});
