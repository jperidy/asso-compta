import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { closeDb, db } from '#lib/server/db';
import { install } from '#lib/server/setup';

export async function freshDatabase() {
	const folder = mkdtempSync(join(tmpdir(), 'asso-compta-'));
	process.env.DATA_DIR = folder;
	process.env.DATABASE_URL = `file:${join(folder, 'app.sqlite')}`;
	process.env.BACKUP_PASSPHRASE = 'a-test-passphrase-long-enough';
	execFileSync('npx', ['prisma', 'migrate', 'deploy'], { env: process.env, stdio: 'pipe' });
	await install({
		organizationName: 'Association de démonstration',
		userName: 'Admin',
		email: 'admin@example.org',
		password: 'correct horse battery'
	});
	return {
		folder,
		async dispose() {
			await closeDb();
			rmSync(folder, { recursive: true, force: true });
		}
	};
}

export const category = (label: string) => db().category.findUniqueOrThrow({ where: { label } });
