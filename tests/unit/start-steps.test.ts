import { describe, expect, it } from 'vitest';
import { startSteps } from '#lib/domain/start';

describe('start steps', () => {
	it('puts the opening balances first, then the files, past years, equipment and values', () => {
		const steps = startSteps({ openingPosted: false, pastYears: 0, equipment: 0 });
		expect(steps.map((step) => step.id)).toEqual([
			'opening',
			'files',
			'past',
			'equipment',
			'values'
		]);
	});

	it('tells what is done when the application can tell', () => {
		const steps = startSteps({ openingPosted: true, pastYears: 2, equipment: 1 });
		expect(steps.find((step) => step.id === 'opening')).toMatchObject({ done: true });
		expect(steps.find((step) => step.id === 'past')?.detail).toBe('2 années reprises.');
		expect(steps.find((step) => step.id === 'equipment')?.detail).toBe('1 fiche.');
	});

	it('leaves undecided what it cannot know', () => {
		const steps = startSteps({ openingPosted: false, pastYears: 0, equipment: 0 });
		expect(steps.find((step) => step.id === 'files')?.done).toBeUndefined();
		expect(steps.find((step) => step.id === 'opening')).toMatchObject({ done: false });
	});
});
