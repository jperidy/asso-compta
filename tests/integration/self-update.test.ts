import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { canUpdateItself, startUpdate, updateRun } from '#lib/server/self-update';

let home: string;
let directory: string;
const place = () => ({ home, directory });
const finished = () =>
	vi.waitFor(() => expect(updateRun(place())?.state).not.toBe('running'), { timeout: 8000 });

function install(script: string) {
	for (const file of ['VERSION', 'release-key.pem']) writeFileSync(join(directory, file), 'x');
	writeFileSync(join(directory, 'install.sh'), script);
	chmodSync(join(directory, 'install.sh'), 0o700);
	mkdirSync(join(home, 'nodevenv/app/24/bin'), { recursive: true });
	writeFileSync(join(home, 'nodevenv/app/24/bin/activate'), '');
}

beforeEach(() => {
	home = mkdtempSync(join(tmpdir(), 'self-update-'));
	directory = join(home, 'app');
	mkdirSync(directory);
});
afterEach(() => {
	vi.unstubAllEnvs();
	rmSync(home, { recursive: true, force: true });
});

describe('updating from the application', () => {
	it('is offered only to an installation made by install.sh', () => {
		expect(canUpdateItself(place())).toBe(false);
		expect(() => startUpdate('9.0.0', 'https://x.example', place())).toThrow(/seule/);
		install('');
		expect(canUpdateItself(place())).toBe(true);
		expect(canUpdateItself({ home, directory: tmpdir() })).toBe(false);
		expect(updateRun(place())).toBeNull();
	});

	it('runs the installed script, with the database but no other secret', async () => {
		vi.stubEnv('DATABASE_URL', 'mysql://u:p@localhost/db');
		vi.stubEnv('BACKUP_PASSPHRASE', 'secret-passphrase');
		install('echo "args $*"; echo "db $DATABASE_URL"; echo "secret[$BACKUP_PASSPHRASE]"');
		startUpdate('9.0.0', 'https://x.example', place());
		await finished();
		const run = updateRun(place())!;
		expect(run).toMatchObject({ state: 'done', to: '9.0.0' });
		expect(run.log).toContain('args app https://x.example 9.0.0');
		expect(run.log).toContain('db mysql://u:p@localhost/db');
		expect(run.log).toContain('secret[]');
		const state = join(home, 'asso-compta-update/app/run.json');
		expect(readFileSync(state, 'utf8')).not.toContain('mysql');
	});

	it('leaves the download progress bars out of the log, whatever the decimal mark', async () => {
		install(
			'printf "##### 26,0%%\\r######## 33.9%%\\r##O=-#  \\r\\n"; echo "Téléchargement terminé"'
		);
		startUpdate('9.0.0', 'https://x.example', place());
		await finished();
		expect(updateRun(place())?.log).toBe('Téléchargement terminé');
	});

	it('refuses a second run, reports a failure and allows another try', async () => {
		install('sleep 1; echo "ERREUR : signature invalide"; exit 1');
		expect(() => startUpdate('9.0.0; rm', 'https://x.example', place())).toThrow(/inattendu/);
		startUpdate('9.0.0', 'https://x.example', place());
		expect(updateRun(place())?.state).toBe('running');
		expect(() => startUpdate('9.0.0', 'https://x.example', place())).toThrow(/déjà en cours/);
		expect(updateRun(place(), Date.now() + 3_600_000)?.state).toBe('failed');
		await finished();
		expect(updateRun(place())).toMatchObject({ state: 'failed' });
		expect(updateRun(place())?.log).toContain('signature invalide');
		startUpdate('9.0.1', 'https://x.example', place());
		await finished();
		expect(updateRun(place())?.to).toBe('9.0.1');
	});
});
