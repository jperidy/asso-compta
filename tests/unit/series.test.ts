import { describe, expect, it } from 'vitest';
import { seriesAddress, seriesDefaults } from '#lib/server/series';

const url = (query: string) => new URL(`http://x/saisie?${query}`);

describe('series entry defaults', () => {
	it('falls back to today and no method without parameters', () => {
		expect(seriesDefaults(url(''), '2026-12-22')).toEqual({
			date: '2026-12-22',
			method: undefined
		});
	});

	it('keeps a valid date and a known method', () => {
		expect(seriesDefaults(url('date=2026-12-01&moyen=CHEQUE'), '2026-12-22')).toEqual({
			date: '2026-12-01',
			method: 'CHEQUE'
		});
	});

	it('ignores a future date, a malformed date and an unknown method', () => {
		expect(seriesDefaults(url('date=2027-01-01&moyen=BITCOIN'), '2026-12-22').date).toBe(
			'2026-12-22'
		);
		expect(seriesDefaults(url('date=hier'), '2026-12-22').date).toBe('2026-12-22');
		expect(seriesDefaults(url('moyen=BITCOIN'), '2026-12-22').method).toBeUndefined();
	});

	it('builds an address that reads back the same values', () => {
		const address = seriesAddress('/operations/recette', '2026-12-01', 'CASH');
		expect(seriesDefaults(new URL(`http://x${address}`), '2026-12-22')).toEqual({
			date: '2026-12-01',
			method: 'CASH'
		});
	});
});
