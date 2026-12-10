import { describe, expect, it } from 'vitest';
import { assertBalanced } from '#lib/domain/accounting';
import { depreciationAccount, depreciationLines } from '#lib/domain/depreciation';

describe('depreciation entry', () => {
	it('writes off an asset account in its twin of class 28', () => {
		expect(depreciationAccount('2154')).toBe('28154');
		expect(depreciationAccount('2183')).toBe('28183');
	});

	it('charges 6811 and credits each class 28 account, balanced', () => {
		const lines = depreciationLines([
			{ assetCode: '2154', yearCents: 20000 },
			{ assetCode: '2154', yearCents: 5000 },
			{ assetCode: '2183', yearCents: 3000 },
			{ assetCode: '2184', yearCents: 0 }
		]);
		expect(lines).toEqual([
			{ accountCode: '6811', debitCents: 28000, creditCents: 0 },
			{ accountCode: '28154', debitCents: 0, creditCents: 25000 },
			{ accountCode: '28183', debitCents: 0, creditCents: 3000 }
		]);
		expect(() => assertBalanced(lines)).not.toThrow();
	});

	it('posts nothing when nothing wears out', () => {
		expect(depreciationLines([])).toEqual([]);
	});
});
