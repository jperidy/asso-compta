import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

// Variables already set win over the file
if (existsSync('.env')) process.loadEnvFile();

const url = process.env.DATABASE_URL ?? 'file:./data/app.sqlite';
const folder = /^(mysql|mariadb):/.test(url) ? 'prisma/mysql' : 'prisma';

export default defineConfig({
	schema: `${folder}/schema.prisma`,
	migrations: { path: `${folder}/migrations` },
	datasource: { url }
});
