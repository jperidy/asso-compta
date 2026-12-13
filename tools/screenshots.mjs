// Pictures of pages at phone, narrow window and desktop widths, to be looked at before shipping
import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const [base, email, password, ...paths] = process.argv.slice(2);
if (!paths.length) {
	console.error('Usage: node tools/screenshots.mjs <base-url> <email> <password> <path>…');
	process.exit(1);
}

const widths = [320, 390, 600, 1280];
await mkdir('screenshots', { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(new URL('/connexion', base).href, { waitUntil: 'networkidle' });
await page.getByLabel('Adresse e-mail').fill(email);
await page.getByLabel(/^Mot de passe/).fill(password);
await page.getByRole('button', { name: 'Se connecter' }).click();
await page.waitForURL((url) => url.pathname !== '/connexion');

let failed = false;
for (const path of paths) {
	for (const width of widths) {
		await page.setViewportSize({ width, height: 800 });
		await page.goto(new URL(path, base).href, { waitUntil: 'networkidle' });
		const excess = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth
		);
		if (excess > 0) {
			failed = true;
			console.error(`${path} at ${width}px: ${excess}px wider than the window`);
		}
		const name = path.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'accueil';
		await page.screenshot({ path: `screenshots/${name}-${width}.png`, fullPage: true });
	}
}
await browser.close();
process.exit(failed ? 1 : 0);
