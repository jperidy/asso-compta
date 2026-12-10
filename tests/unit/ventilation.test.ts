import { describe, expect, it } from 'vitest';
import {
	mainCategoryId,
	remainderCents,
	shareOut,
	splitProblem,
	type SplitLine
} from '#lib/domain/ventilation';

const line = (amountCents: number, categoryId = 1, extra: Partial<SplitLine> = {}): SplitLine => ({
	label: 'x',
	amountCents,
	categoryId,
	axisValueId: null,
	serviceStart: '',
	serviceEnd: '',
	...extra
});

describe('splitting a document over several lines', () => {
	it('accepts lines that add up to the total', () => {
		expect(splitProblem(10000, [line(7000), line(3000)])).toBeNull();
	});

	it('says what is left to share out, or by how much it is exceeded', () => {
		expect(splitProblem(10000, [line(7000)])).toContain('Il reste');
		expect(splitProblem(10000, [line(7000), line(4000)])).toContain('dépassent');
		expect(remainderCents(10000, [line(7000)])).toBe(3000);
	});

	it('refuses an empty split, a zero line and a line of the other sign', () => {
		expect(splitProblem(10000, [])).toContain('au moins une ligne');
		expect(splitProblem(10000, [line(10000), line(0)])).toContain('nul');
		expect(splitProblem(10000, [line(12000), line(-2000)])).toContain('même sens');
	});

	it('accepts a credit note split over lines', () => {
		expect(splitProblem(-5000, [line(-3000), line(-2000)])).toBeNull();
	});

	it('wants both ends of a period, in order', () => {
		expect(splitProblem(100, [line(100, 1, { serviceStart: '2026-01-01' })])).toContain('début et');
		expect(
			splitProblem(100, [line(100, 1, { serviceStart: '2026-02-01', serviceEnd: '2026-01-01' })])
		).toContain('précède');
		expect(
			splitProblem(100, [line(100, 1, { serviceStart: '2026-01-01', serviceEnd: '2026-12-31' })])
		).toBeNull();
	});

	it('shows the category carrying most of the amount', () => {
		expect(mainCategoryId([line(2000, 4), line(8000, 9), line(500, 2)])).toBe(9);
		expect(mainCategoryId([line(-9000, 3), line(-100, 5)])).toBe(3);
	});

	it('shares a total without losing a cent', () => {
		const shares = shareOut(10000, [1, 1, 1]);
		expect(shares.reduce((a, b) => a + b, 0)).toBe(10000);
		expect(shares).toEqual([3333, 3333, 3334]);
	});
});
