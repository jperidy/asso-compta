import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const html = readFileSync('src/app.html', 'utf8');
const manifest = JSON.parse(readFileSync('static/manifest.webmanifest', 'utf8'));

/** Width and height, read from the header of the PNG file */
const sizeOf = (path: string) => {
	const file = readFileSync(`static${path}`);
	return `${file.readUInt32BE(16)}x${file.readUInt32BE(20)}`;
};

describe('adding the application to a phone', () => {
	it('gives what a browser asks before offering to install it', () => {
		expect(manifest).toMatchObject({ short_name: 'Compta', start_url: '/', display: 'standalone' });
		const sizes = manifest.icons.map((icon: { sizes: string }) => icon.sizes);
		expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']));
	});

	it('ships every icon at the size it announces', () => {
		for (const icon of manifest.icons) expect(sizeOf(icon.src)).toBe(icon.sizes);
		expect(sizeOf('/app-icons/apple-touch-icon.png')).toBe('180x180');
	});

	it('is announced by every page, iPhones included', () => {
		expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest" />');
		expect(html).toContain(
			'<link rel="apple-touch-icon" href="/app-icons/apple-touch-icon.png" />'
		);
		expect(html).toContain('<meta name="apple-mobile-web-app-title" content="Compta" />');
	});
});
