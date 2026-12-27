import { describe, expect, it } from 'vitest';
import { certainPairs, isNearMove } from '#lib/domain/cash-pairs';

const move = (date: string, amountCents = 80000) => ({ date, amountCents });

describe('cash movements written by hand and lines of the statement', () => {
	it('needs the same amount to the euro, the same direction and close dates', () => {
		expect(isNearMove(move('2027-03-01'), move('2027-03-31'))).toBe(true);
		expect(isNearMove(move('2027-03-01'), move('2027-04-01'))).toBe(false);
		expect(isNearMove(move('2027-03-01', 40), move('2027-03-01', -40))).toBe(false);
		expect(isNearMove(move('2027-03-01'), move('2027-03-01', 80100))).toBe(true);
		expect(isNearMove(move('2027-03-01'), move('2027-03-01', 80101))).toBe(false);
	});

	it('links alone only a line that comes after the entry, with no other choice', () => {
		const written = move('2027-03-06');
		const line = move('2027-03-08');
		expect(certainPairs([line], [written])).toEqual([{ line, move: written }]);
		expect(certainPairs([move('2027-03-05')], [written])).toEqual([]);
		expect(certainPairs([line, move('2027-03-09')], [written])).toEqual([]);
		expect(certainPairs([line], [written, move('2027-03-07')])).toEqual([]);
	});

	it('leaves the choice when another amount is within a euro', () => {
		const written = move('2027-03-06');
		expect(certainPairs([move('2027-03-08')], [written, move('2027-03-06', 80050)])).toEqual([]);
		expect(certainPairs([move('2027-03-08'), move('2027-03-08', 80060)], [written])).toEqual([]);
	});
});
