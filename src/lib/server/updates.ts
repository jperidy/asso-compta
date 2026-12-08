import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { relative } from 'node:path';
import pkg from '../../../package.json' with { type: 'json' };
import { readConfig } from './config';

export const installedVersion = pkg.version;

export interface Release {
	version: string;
	url: string;
}

export function isNewer(version: string, than: string) {
	return version.localeCompare(than, undefined, { numeric: true }) > 0;
}

let cached: { at: number; release: Release | null } | undefined;

/** Asks the project for its latest release, once a day at most. Nothing about the association is sent */
export async function latestRelease(request: typeof fetch = fetch, now = Date.now()) {
	const { updateCheck, releasesUrl } = readConfig();
	if (!updateCheck) return null;
	// A failed question is asked again sooner
	if (cached && now - cached.at < (cached.release ? 86_400_000 : 600_000)) return cached.release;
	let release: Release | null = null;
	try {
		const api = releasesUrl.replace('https://github.com/', 'https://api.github.com/repos/');
		const response = await request(`${api}/latest`, {
			headers: { 'user-agent': 'asso-compta', accept: 'application/vnd.github+json' },
			signal: AbortSignal.timeout(3000)
		});
		if (response.ok) {
			const { tag_name } = (await response.json()) as { tag_name: string };
			const version = /^v(\d+\.\d+\.\d+)$/.exec(tag_name)?.[1];
			if (version) release = { version, url: `${releasesUrl}/tag/v${version}` };
		}
	} catch {
		// No network, or an unexpected answer: the page says that it could not check
	}
	cached = { at: now, release };
	return release;
}

export const forgetLatestRelease = () => (cached = undefined);

/** The commands to type, when this application was installed by install.sh */
export function updateCommands(origin: string) {
	if (!existsSync('VERSION')) return null;
	const { releasesUrl } = readConfig();
	return [
		`curl -fsSLO ${releasesUrl}/latest/download/install.sh`,
		`bash install.sh ${relative(homedir(), process.cwd())} ${origin}`
	].join('\n');
}
