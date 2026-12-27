import { dayGap } from './bank';

/** Money moved between the cash box and the bank, signed as the bank sees it: a deposit is positive */
export interface CashMove {
	date: string;
	amountCents: number;
}

/** Between the day written by hand and the day of the bank: weekends, and an entry made later */
export const cashPairDays = 30;

/** A slip in the amount written by hand; what the bank received decides */
export const cashPairGapCents = 100;

export const isNearMove = (a: CashMove, b: CashMove) =>
	Math.sign(a.amountCents) === Math.sign(b.amountCents) &&
	Math.abs(a.amountCents - b.amountCents) <= cashPairGapCents &&
	dayGap(a.date, b.date) <= cashPairDays;

/**
 * Pairs that need no one to decide: the bank line comes on the day written by hand or after it, and
 * neither of the two could go with anything else, to the euro. `lines` holds every line of the account
 * that may be the one, booked or not, cash or not: any of them makes a doubt.
 */
export const certainPairs = <Line extends CashMove, Move extends CashMove>(
	lines: Line[],
	moves: Move[]
) =>
	lines.flatMap((line) => {
		const [move, ...others] = moves.filter((m) => isNearMove(line, m));
		if (!move || others.length || line.date < move.date) return [];
		return lines.filter((l) => isNearMove(l, move)).length === 1 ? [{ line, move }] : [];
	});
