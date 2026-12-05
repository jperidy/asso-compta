import { describe, expect, it } from 'vitest';
import { paginate } from '#lib/domain/pages';

const list = Array.from({ length: 120 }, (_, i) => i + 1);

describe('paginate', () => {
	it('cuts the list and keeps the page within range', () => {
		expect(paginate(list, 3)).toMatchObject({ page: 3, count: 3, first: 101, last: 120 });
		expect(paginate(list, 99).page).toBe(3);
		expect(paginate(list, Number.NaN).page).toBe(1);
		expect(paginate([], 1)).toMatchObject({ count: 1, first: 0, last: 0 });
	});
});
