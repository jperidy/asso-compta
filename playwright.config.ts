import { defineConfig, devices } from '@playwright/test';

const port = 4390;
const data = 'data/e2e';

export default defineConfig({
	testDir: 'tests/e2e',
	workers: 1,
	use: { baseURL: `http://localhost:${port}`, ...devices['Desktop Chrome'] },
	webServer: {
		command: `rm -rf ${data} && mkdir -p ${data} && npx prisma migrate deploy && node build`,
		url: `http://localhost:${port}/installation`,
		reuseExistingServer: false,
		timeout: 300_000,
		env: {
			PORT: String(port),
			ORIGIN: `http://localhost:${port}`,
			DATA_DIR: data,
			DATABASE_URL: `file:./${data}/app.sqlite`,
			BODY_SIZE_LIMIT: '15M',
			BACKUP_PASSPHRASE: 'end-to-end-passphrase-value',
			// The tests must not depend on GitHub
			UPDATE_CHECK: 'off',
			SCHOOL_CALENDAR_URL: 'off',
			// E-mails stay in memory: nothing connects anywhere
			MAIL_SINK: 'memory'
		}
	}
});
