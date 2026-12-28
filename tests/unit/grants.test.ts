import { describe, expect, it } from 'vitest';
import {
	grantEnd,
	grantLines,
	grantReleasedAt,
	grantYearRelease,
	releasedAt,
	unlistedCents,
	type FullGrant
} from '#lib/domain/grants';
import { depreciation } from '#lib/domain/inventory';

const grant: FullGrant = {
	amountCents: 100000,
	startDate: '2026-07-01',
	years: 5,
	releasedBeforeCents: 0,
	releasedUntil: '',
	assets: []
};
const year = (label: number) => ({ startDate: `${label}-01-01`, endDate: `${label}-12-31` });

/** Year by year, each one knowing what the previous ones booked */
function schedule(of: FullGrant, from: number, count: number) {
	const booked: number[] = [];
	for (let index = 0; index < count; index++) {
		const before = booked.reduce((sum, cents) => sum + cents, 0);
		booked.push(grantYearRelease(of, year(from + index), before));
	}
	return booked;
}

describe('a grant with its own dates', () => {
	it('ends the day before the anniversary', () => {
		expect(grantEnd(grant)).toBe('2031-06-30');
	});

	it('releases by day within the year', () => {
		expect(releasedAt(grant, '2026-06-30')).toBe(0);
		expect(releasedAt(grant, '2026-12-31')).toBe(10082);
		expect(
			releasedAt({ ...grant, startDate: '2026-10-01', amountCents: 350000 }, '2026-12-31')
		).toBe(17644);
	});

	it('adds up to the cent, whatever the rounding of each year', () => {
		for (const amountCents of [100000, 350000, 99999, 7]) {
			const years = schedule({ ...grant, amountCents }, 2026, 7);
			expect(years.reduce((sum, cents) => sum + cents, 0)).toBe(amountCents);
			expect(years.at(-1)).toBe(0);
		}
	});

	it('waits while neither the asset nor the dates are known', () => {
		expect(schedule({ ...grant, startDate: '', years: 0 }, 2026, 3)).toEqual([0, 0, 0]);
	});
});

describe('a grant which pays assets', () => {
	const boat = { date: '2026-07-01', amountCents: 900000, years: 5 };

	it('follows the depreciation of the asset, not the date of the payment', () => {
		const paid = {
			...grant,
			amountCents: 350000,
			startDate: '',
			years: 0,
			assets: [{ amountCents: 350000, asset: boat }]
		};
		expect(schedule(paid, 2026, 1)).toEqual([35288]);
		const wear = depreciation(boat, 2026).yearCents / boat.amountCents;
		expect(35288 / 350000).toBeCloseTo(wear, 4);
		expect(schedule(paid, 2026, 7).reduce((sum, cents) => sum + cents, 0)).toBe(350000);
	});

	it('releases nothing on the part no asset uses', () => {
		const paid = { ...grant, assets: [{ amountCents: 60000, asset: boat }] };
		expect(grantReleasedAt(paid, year(2040))).toBe(60000);
	});

	it('applies the dates of the grant to an asset which is not written off', () => {
		const land = { date: '2026-01-01', amountCents: 500000, years: 0 };
		const paid = {
			...grant,
			startDate: '2026-01-01',
			years: 10,
			assets: [{ amountCents: 100000, asset: land }]
		};
		expect(schedule(paid, 2026, 2)).toEqual([10000, 10000]);
		expect(schedule({ ...paid, startDate: '', years: 0 }, 2026, 1)).toEqual([0]);
	});
});

describe('a grant older than the books', () => {
	const old = {
		...grant,
		startDate: '2024-01-01',
		releasedBeforeCents: 40000,
		releasedUntil: '2025-12-31'
	};

	it('never releases again what was already released', () => {
		expect(grantYearRelease(old, year(2025), 0)).toBe(0);
		expect(schedule(old, 2026, 4)).toEqual([20000, 20000, 20000, 0]);
	});

	it('catches up in the open year a difference with what was booked', () => {
		expect(grantYearRelease({ ...old, releasedBeforeCents: 35000 }, year(2026), 0)).toBe(25000);
		expect(grantYearRelease({ ...old, releasedBeforeCents: 65000 }, year(2026), 0)).toBe(-5000);
	});
});

it('debits 139 and credits 747, the other way round for a correction', () => {
	const sides = (cents: number) =>
		grantLines(cents).map((l) => [l.accountCode, l.debitCents, l.creditCents]);
	expect(sides(500)).toEqual([
		['139', 500, 0],
		['747', 0, 500]
	]);
	expect(sides(-500)).toEqual([
		['747', 500, 0],
		['139', 0, 500]
	]);
	expect(grantLines(0)).toEqual([]);
});

it('tells what account 131 holds without a grant', () => {
	const running = { amountCents: 350000, finished: false };
	const finished = { amountCents: 100000, finished: true };
	expect(unlistedCents(850000, [running])).toBe(500000);
	expect(unlistedCents(350000, [running, finished])).toBe(0);
	expect(unlistedCents(450000, [running, finished])).toBe(0);
	expect(unlistedCents(0, [running])).toBe(-350000);
});
