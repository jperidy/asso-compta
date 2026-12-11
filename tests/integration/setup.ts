import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as mariadb from 'mariadb';
import { closeDb, db, isMysql } from '#lib/server/db';
import { install } from '#lib/server/setup';

// SQLite by default; a MySQL or MariaDB server where databases can be created otherwise
const serverUrl = process.env.TEST_DATABASE_URL ?? '';

async function server(statement: string) {
	const connection = await mariadb.createConnection(serverUrl.replace(/^mysql:/, 'mariadb:'));
	await connection.query(statement);
	await connection.end();
}

export async function freshDatabase() {
	const folder = mkdtempSync(join(tmpdir(), 'asso-compta-'));
	process.env.DATA_DIR = folder;
	const mysql = isMysql(serverUrl);
	const name = `test_${randomBytes(6).toString('hex')}`;
	if (mysql) await server(`CREATE DATABASE ${name}`);
	process.env.DATABASE_URL = mysql
		? serverUrl.replace(/\/[^/]*$/, `/${name}`)
		: `file:${join(folder, 'app.sqlite')}`;
	process.env.BACKUP_PASSPHRASE = 'a-test-passphrase-long-enough';
	const template = process.env.TEST_TEMPLATE_DATABASE;
	if (template && !mysql) copyFileSync(template, join(folder, 'app.sqlite'));
	else execFileSync('npx', ['prisma', 'migrate', 'deploy'], { env: process.env, stdio: 'pipe' });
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
			if (mysql) await server(`DROP DATABASE ${name}`);
			rmSync(folder, { recursive: true, force: true });
		}
	};
}

export const category = (label: string) => db().category.findUniqueOrThrow({ where: { label } });
