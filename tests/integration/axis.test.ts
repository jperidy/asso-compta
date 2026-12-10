import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
	addAxisValue,
	axisChoices,
	setAxisLabel,
	setAxisValueActive
} from '#lib/server/services/axis';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;

beforeAll(async () => {
	context = await freshDatabase();
});
afterAll(() => context.dispose());

describe('analysis axis', () => {
	it('offers nothing until it is named', async () => {
		await setAxisLabel('');
		expect(await axisChoices()).toBeNull();
	});

	it('lists the active values under the chosen name', async () => {
		await setAxisLabel(' Activité ');
		await addAxisValue('Voile scolaire');
		await addAxisValue('Stages');
		const choices = await axisChoices();
		expect(choices?.label).toBe('Activité');
		expect(choices?.values.map((value) => value.name)).toEqual(['Voile scolaire', 'Stages']);
	});

	it('refuses an empty or repeated value', async () => {
		await expect(addAxisValue('  ')).rejects.toThrow('Indiquez un nom');
		await expect(addAxisValue('Stages')).rejects.toThrow('existe déjà');
	});

	it('hides a deactivated value from the choices', async () => {
		const [first] = (await axisChoices())!.values;
		await setAxisValueActive(first!.id, false);
		expect((await axisChoices())!.values.map((value) => value.name)).toEqual(['Stages']);
	});
});
