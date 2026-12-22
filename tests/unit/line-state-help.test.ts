import { describe, expect, it } from 'vitest';
import { lineStateHelp, lineStates } from '#lib/domain/bank';

describe('bank line states', () => {
	it('explains every state shown to the user', () => {
		for (const state of Object.keys(lineStates)) {
			expect(lineStateHelp[state as keyof typeof lineStates].length).toBeGreaterThan(10);
		}
	});
});
