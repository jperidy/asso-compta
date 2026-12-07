// Dumps the database named by DATABASE_URL (environment or .env) into the folder given as argument
import { spawnSync } from 'node:child_process';
import { openSync, existsSync } from 'node:fs';

// Variables already set win over the file
if (existsSync('.env')) process.loadEnvFile();
const url = process.env.DATABASE_URL;
const folder = process.argv[2];

if (url.startsWith('file:')) {
	const file = url.slice('file:'.length);
	if (existsSync(file)) {
		const { DatabaseSync } = await import('node:sqlite');
		new DatabaseSync(file).prepare('VACUUM INTO ?').run(`${folder}/database.sqlite`);
	}
} else {
	const { username, password, hostname, port, pathname } = new URL(url);
	const result = spawnSync(
		'mysqldump',
		[
			'--single-transaction',
			'--no-tablespaces',
			`--host=${hostname}`,
			`--port=${port || 3306}`,
			`--user=${decodeURIComponent(username)}`,
			pathname.slice(1)
		],
		{
			env: { ...process.env, MYSQL_PWD: decodeURIComponent(password) },
			stdio: ['ignore', openSync(`${folder}/database.sql`, 'w', 0o600), 'inherit']
		}
	);
	if (result.status !== 0) {
		console.error('La sauvegarde de la base a échoué.', result.error?.message ?? '');
		process.exit(1);
	}
}
