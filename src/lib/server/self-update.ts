import { spawn } from 'node:child_process';
import {
	closeSync,
	copyFileSync,
	existsSync,
	mkdirSync,
	openSync,
	readFileSync,
	rmSync,
	writeFileSync
} from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join, relative } from 'node:path';
import { BusinessError } from './errors';
import { installedVersion } from './updates';

// A process killed by the host leaves no exit status
const abandonedAfterMs = 30 * 60 * 1000;

export interface Place {
	directory: string;
	home: string;
}

const here = (): Place => ({ directory: process.cwd(), home: homedir() });

export interface UpdateRun {
	state: 'running' | 'done' | 'failed';
	from: string;
	to: string;
	startedAt: string;
	log: string;
}

/** The application root, when this copy was installed by install.sh in a cPanel application */
function applicationRoot({ directory, home }: Place) {
	const root = relative(home, directory);
	if (!root || root.startsWith('..') || isAbsolute(root)) return null;
	const needed = ['VERSION', 'release-key.pem', 'install.sh'].map((file) => join(directory, file));
	needed.push(join(home, 'nodevenv', root, '24/bin/activate'));
	return needed.every((file) => existsSync(file)) ? root : null;
}

export const canUpdateItself = (place = here()) => applicationRoot(place) !== null;

// Outside the application: its code and data are replaced and copied during the update
const stateFolder = (root: string, home: string) =>
	join(home, 'asso-compta-update', root.replaceAll('/', '_'));

const read = (file: string) => (existsSync(file) ? readFileSync(file, 'utf8') : null);

/** Without the download progress bar */
const readableLog = (log: string) =>
	log
		.split(/[\r\n]+/)
		.filter((line) => !/^[\s#=O.,%\d-]*$/.test(line))
		.slice(-40)
		.join('\n');

export function updateRun(place = here(), now = Date.now()): UpdateRun | null {
	const root = applicationRoot(place);
	if (!root) return null;
	const folder = stateFolder(root, place.home);
	const saved = read(join(folder, 'run.json'));
	if (!saved) return null;
	const run = JSON.parse(saved) as Pick<UpdateRun, 'from' | 'to' | 'startedAt'>;
	const status = read(join(folder, 'exit'))?.trim();
	const abandoned = now - Date.parse(run.startedAt) > abandonedAfterMs;
	return {
		...run,
		state: status ? (status === '0' ? 'done' : 'failed') : abandoned ? 'failed' : 'running',
		log: readableLog(read(join(folder, 'update.log')) ?? '')
	};
}

/**
 * Runs the install.sh shipped in the installed, signed release, detached: it outlives the restart it
 * causes. That script installs nothing without a valid signature.
 */
export function startUpdate(version: string, origin: string, place = here()) {
	const root = applicationRoot(place);
	if (!root) throw new BusinessError('Cette installation ne peut pas se mettre à jour seule.');
	if (!/^\d+\.\d+\.\d+$/.test(version)) throw new BusinessError('Numéro de version inattendu.');
	const running = new BusinessError('Une mise à jour est déjà en cours.');
	if (updateRun(place)?.state === 'running') throw running;

	const folder = stateFolder(root, place.home);
	mkdirSync(folder, { recursive: true, mode: 0o700 });
	for (const file of ['run.json', 'exit']) rmSync(join(folder, file), { force: true });
	const run = { from: installedVersion, to: version, startedAt: new Date().toISOString() };
	try {
		writeFileSync(join(folder, 'run.json'), JSON.stringify(run), { flag: 'wx', mode: 0o600 });
	} catch {
		throw running;
	}
	copyFileSync(join(place.directory, 'install.sh'), join(folder, 'install.sh'));

	// Only what the script needs: the other secrets of the application stay here
	const env: Record<string, string> = {
		HOME: place.home,
		PATH: [process.env.PATH, '/usr/local/bin:/usr/bin:/bin'].filter(Boolean).join(':')
	};
	for (const name of ['DATABASE_URL', 'RELEASES_URL', 'LANG', 'RESTART_DELAY']) {
		const value = process.env[name];
		if (value) env[name] = value;
	}
	const log = openSync(join(folder, 'update.log'), 'w', 0o600);
	const child = spawn(
		'bash',
		['-c', 'bash "$0" "$@"; echo $? >exit', './install.sh', root, origin, version],
		{ cwd: folder, env, detached: true, stdio: ['ignore', log, log] }
	);
	child.on('error', () => writeFileSync(join(folder, 'exit'), '1'));
	child.unref();
	closeSync(log);
}
