import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	resolve: { alias: { '#lib': fileURLToPath(new URL('./src/lib', import.meta.url)) } },
	test: {
		include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'],
		globalSetup: ['tests/global-setup.ts'],
		fileParallelism: !process.env.TEST_DATABASE_URL,
		testTimeout: 30_000,
		hookTimeout: 120_000,
		coverage: {
			provider: 'v8',
			include: ['src/lib/domain/**/*.ts', 'src/lib/server/**/*.ts'],
			exclude: ['src/lib/server/generated/**'],
			thresholds: { lines: 80, functions: 80, statements: 80, branches: 65 }
		}
	}
});
