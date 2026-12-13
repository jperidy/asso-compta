import { chromium } from '@playwright/test';
const browser = await chromium.launch();
const page = await browser.newPage();
const base = 'http://localhost:4455';
await page.goto(base + '/connexion', { waitUntil: 'networkidle' });
await page.getByLabel('Adresse e-mail').fill('essai@example.org');
await page.getByLabel(/^Mot de passe/).fill('mot de passe d essai');
await page.getByRole('button', { name: 'Se connecter' }).click();
await page.waitForURL((u) => u.pathname !== '/connexion');
const get = async (path) => {
	const r = await page.request.get(base + path);
	const body = await r.body();
	console.log(r.status(), body.length, path);
};
const exercice = 1;
for (const f of ['archive', 'fec', 'journal', 'grand-livre', 'balance', 'resultat'])
	await get(`/exports/telecharger?exercice=${exercice}&format=${f}`);
for (const p of ['/archives/export', '/banque/operations/export', '/caisse/export', '/conventions/export', '/inventaire/valeurs/export', '/ventes/chiffre-affaires/export', '/reglages/controles/rapport', '/pieces/1'])
	await get(p);
for (const list of ['/ventes', '/operations/recus']) {
	await page.goto(base + list, { waitUntil: 'networkidle' });
	const hrefs = await page.locator('main a[href]').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
	const id = hrefs.map((h) => /(?:ventes|recus)\/(\d+)/.exec(h)?.[1]).find(Boolean);
	if (id) await get(`${list}/${id}/pdf`);
}
await page.goto(base + '/reglages/sauvegardes', { waitUntil: 'networkidle' });
const backup = await page.locator('a[download]').first().getAttribute('href');
await get(backup);
await browser.close();
