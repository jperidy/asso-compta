// Draws the home screen icons of static/app-icons from the same shape as the favicon
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const bars = (scale) =>
	`<g transform="translate(16 16) scale(${scale}) translate(-12 -12)"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" fill="none" stroke="white" stroke-width="2.4" stroke-linecap="round"/></g>`;

// Phones cut their own shape in a full square; `maskable` keeps the drawing inside the central 80 %
const icons = [
	{ name: 'icon-192', size: 192, radius: 8, scale: 1 },
	{ name: 'icon-512', size: 512, radius: 8, scale: 1 },
	{ name: 'icon-maskable-512', size: 512, radius: 0, scale: 0.85 },
	{ name: 'apple-touch-icon', size: 180, radius: 0, scale: 1 }
];

mkdirSync('static/app-icons', { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
for (const { name, size, radius, scale } of icons) {
	await page.setViewportSize({ width: size, height: size });
	await page.setContent(
		`<style>body{margin:0}svg{display:block}</style><svg width="${size}" height="${size}" viewBox="0 0 32 32"><rect width="32" height="32" rx="${radius}" fill="#4338ca"/>${bars(scale)}</svg>`
	);
	await page.screenshot({ path: `static/app-icons/${name}.png`, omitBackground: true });
}
await browser.close();
