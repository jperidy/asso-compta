import { describe, expect, it } from 'vitest';
import { isLocked, monthEnds } from '#lib/domain/lock';

describe('the period lock', () => {
	it('locks the day itself and everything before it', () => {
		expect(isLocked('2026-03-31', '2026-03-31')).toBe(true);
		expect(isLocked('2026-03-15', '2026-03-31')).toBe(true);
		expect(isLocked('2026-04-01', '2026-03-31')).toBe(false);
	});

	it('locks nothing without a date', () => {
		expect(isLocked('2020-01-01', '')).toBe(false);
	});

	it('lists month ends oldest first, leap years and December included', () => {
		expect(monthEnds('2028-03-10', 4)).toEqual([
			'2027-12-31',
			'2028-01-31',
			'2028-02-29',
			'2028-03-31'
		]);
	});
});
