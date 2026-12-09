import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function pageServers(folder: string): string[] {
	return readdirSync(folder).flatMap((name) => {
		const path = join(folder, name);
		if (statSync(path).isDirectory()) return pageServers(path);
		return name === '+page.server.ts' ? [path] : [];
	});
}

describe('form actions of the routes', () => {
	it('never mix the default action with named ones (SvelteKit refuses it)', () => {
		const offenders = pageServers('src/routes').filter((path) => {
			const source = readFileSync(path, 'utf8');
			const start = source.indexOf('export const actions = {');
			if (start < 0) return false;
			const keys = [...source.slice(start).matchAll(/^\t(\w+):/gm)].map((m) => m[1]);
			return keys.includes('default') && keys.length > 1;
		});
		expect(offenders).toEqual([]);
	});
});
