import { beforeAll, describe, expect, it } from 'vitest';
import { disabledModules, setDisabledModules } from '#lib/server/organization';
import { freshDatabase } from './setup';

describe('modules', () => {
	beforeAll(async () => {
		await freshDatabase();
	});

	it('starts with everything enabled and stores the disabled ones', async () => {
		expect(await disabledModules()).toEqual([]);
		await setDisabledModules(['budget', 'unknown', 'banque']);
		expect(await disabledModules()).toEqual(['banque', 'budget']);
		await setDisabledModules([]);
		expect(await disabledModules()).toEqual([]);
	});
});
