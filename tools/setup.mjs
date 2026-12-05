// First installation: asks which database to use and writes .env, then creates the tables
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

if (existsSync('.env')) {
	console.error('Le fichier .env existe déjà : il n’est pas modifié.');
	process.exit(1);
}

const input = createInterface({ input: process.stdin });
const answers = input[Symbol.asyncIterator]();
async function ask(question, fallback = '') {
	process.stdout.write(`${question}${fallback ? ` [${fallback}]` : ''} : `);
	const { value } = await answers.next();
	return value?.trim() || fallback;
}

console.log(
	'Base de données :\n  1. SQLite : un simple fichier, rien à créer\n  2. MySQL ou MariaDB'
);
const choice = await ask('Votre choix', '1');
if (choice !== '1' && choice !== '2') {
	console.error('Répondez 1 ou 2.');
	process.exit(1);
}

const dataDir = await ask('Dossier des données', './data');
let url = `file:${dataDir}/app.sqlite`;
if (choice === '2') {
	const host = await ask('Serveur', 'localhost');
	const port = await ask('Port', '3306');
	const name = await ask('Nom de la base (déjà créée)');
	const user = await ask('Utilisateur');
	const password = await ask('Mot de passe (affiché à l’écran)');
	url = `mysql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${name}`;
}
const origin = await ask('Adresse publique de l’application', 'http://localhost:3000');
input.close();

writeFileSync(
	'.env',
	[
		`DATA_DIR=${dataDir}`,
		`DATABASE_URL=${url}`,
		'STORAGE_DRIVER=local',
		`BACKUP_PASSPHRASE=${randomBytes(32).toString('hex')}`,
		`ORIGIN=${origin}`,
		'BODY_SIZE_LIMIT=50M',
		''
	].join('\n'),
	{ mode: 0o600 }
);
execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
	stdio: 'inherit',
	env: { ...process.env, DATABASE_URL: url }
});
console.log(
	'\nTerminé. Conservez BACKUP_PASSPHRASE (dans .env) hors de ce serveur : sans elle, les sauvegardes sont illisibles.'
);
