import { describe, expect, it } from 'vitest';
import { levelOnApp, serializeAccess } from '#lib/domain/permissions';
import { accessApps, appById, appOf, currentTab, openApps, platformApps } from '#lib/domain/apps';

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
		expect(accessApps.some((app) => app.id === 'mes-heures')).toBe(false);
		expect(serializeAccess({ equipe: 'write', 'mes-heures': 'write' })).toBe('equipe:write');
	});

	it('finds the application of a page, the longest prefix winning', () => {
		expect(appOf('/depenses/3/banque')?.id).toBe('depenses');
		expect(appOf('/banque/operations/4')?.id).toBe('tresorerie');
		expect(appOf('/caisse')?.id).toBe('tresorerie');
		expect(appOf('/caisse/controles')?.id).toBe('tresorerie');
		expect(appOf('/caisse/comptage/2/proces-verbal')?.id).toBe('caisse');
		expect(appOf('/operations/recette')?.id).toBe('ventes');
		expect(appOf('/operations/cotisations/nouvelle')?.id).toBe('adhesions');
		expect(appOf('/operations/recus/3')?.id).toBe('adhesions');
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
		expect(onlyCash.map((app) => app.id)).toEqual(['caisse']);
		expect(onlyCash[0]!.tabs.map((tab) => tab.label)).toEqual(['Encaisser', 'Journée', 'Produits']);
		expect(onlyCash[0]!.home).toBe('/comptoir');
		expect(openApps(() => false)).toEqual([]);
		expect(openApps(() => true).map((app) => app.id)).toEqual(platformApps.map((app) => app.id));
		const noCounter = openApps((href) => !href.startsWith('/comptoir'));
		expect(noCounter.find((app) => app.id === 'caisse')?.tabs.map((tab) => tab.label)).toEqual([
			'Comptages'
		]);
		expect(appById('budget')?.label).toBe('Budget');
	});

	it('highlights the tab of the page being read', () => {
		const tabs = appById('ventes')!.tabs;
		expect(currentTab(tabs, '/ventes', '?type=factures')?.label).toBe('Factures');
		expect(currentTab(tabs, '/ventes', '?type=devis')?.label).toBe('Devis');
		expect(currentTab(tabs, '/ventes/12', '')?.label).toBe('Devis');
		expect(currentTab(tabs, '/ventes/produits/3', '')?.label).toBe('Produits et tarifs');
		expect(currentTab(tabs, '/operations/mouvement', '')?.label).toBe('Autres recettes');
		const cash = appById('tresorerie')!.tabs;
		expect(currentTab(cash, '/caisse/controles')?.label).toBe('Espèces et chèques');
		expect(currentTab(cash, '/banque/operations/4')?.label).toBe('À traiter');
		expect(currentTab(cash, '/banque')?.label).toBe('Banque');
		expect(currentTab(cash, '/aide')).toBeUndefined();
	});
});
