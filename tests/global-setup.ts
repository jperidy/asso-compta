import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Migrating takes seconds: SQLite databases are migrated once, then copied for each test file
export default function setup() {
	if (process.env.TEST_DATABASE_URL) return;
	const folder = mkdtempSync(join(tmpdir(), 'asso-compta-template-'));
	const template = join(folder, 'app.sqlite');
	execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
		env: { ...process.env, DATABASE_URL: `file:${template}` },
		stdio: 'pipe'
	});
	process.env.TEST_TEMPLATE_DATABASE = template;
	return () => rmSync(folder, { recursive: true, force: true });
}
