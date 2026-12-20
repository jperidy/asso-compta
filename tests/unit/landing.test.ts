import { describe, expect, it } from 'vitest';
import { extendHistory } from '#lib/domain/bank';
import { forecastCurve, monthPosition, smoothPath, yearCurve } from '#lib/domain/chart';
import { expectedRemainder, remainderShares } from '#lib/domain/budget';
import {
	byPrefix,
	correctedRemaining,
	explainRemainder,
	remainingCents,
	roleOfAccount
} from '#lib/domain/landing';
import { readPastAccounts } from '#lib/domain/past-accounts';

const noHistory = { flows: [], years: [] };
const pending = { actualCents: -40000, aheadCents: 0, budgetCents: -100000, typedCents: null };

describe('accounts of the income statement', () => {
	it('knows what each class is', () => {
		expect(roleOfAccount('70615000')).toBe('REVENUE');
		expect(roleOfAccount('741')).toBe('SUBSIDY');
		expect(roleOfAccount('7470')).toBe('GRANT_RELEASE');
		expect(roleOfAccount('756')).toBe('OTHER_INCOME');
		expect(roleOfAccount('6411')).toBe('STAFF');
		expect(roleOfAccount('6061')).toBe('DIRECT_COST');
		expect(roleOfAccount('616')).toBe('EXTERNAL_COST');
		expect(roleOfAccount('6811')).toBe('DEPRECIATION');
	});

	it('follows the longest account number', () => {
		const map = new Map([
			['606', 'a'],
			['6061', 'b']
		]);
		expect(byPrefix(map, '60610000')).toBe('b');
		expect(byPrefix(map, '6064')).toBe('a');
		expect(byPrefix(map, '616')).toBeUndefined();
	});
});

describe('what is left to book', () => {
	const history = {
		years: [2025],
		flows: [
			{ date: '2025-12-10', amountCents: -1000 },
			{ date: '2025-12-31', amountCents: -7000 }
		]
	};

	it('replays what past years booked after the same date', () => {
		expect(remainingCents(pending, history, '2026-12-10')).toBe(-7000);
	});

	it('expects the budget when no past year is known', () => {
		expect(remainingCents(pending, noHistory, '2026-12-10')).toBe(-60000);
		expect(remainingCents({ ...pending, actualCents: -120000 }, noHistory, '2026-12-10')).toBe(0);
		expect(remainingCents({ ...pending, budgetCents: null }, noHistory, '2026-12-10')).toBe(0);
	});

	it('takes the typed figure of a year-end line', () => {
		const typed = { ...pending, actualCents: 0, typedCents: -22500 };
		expect(remainingCents(typed, history, '2026-12-10')).toBe(-22500);
	});

	it('does not count twice what is already booked ahead', () => {
		expect(remainingCents({ ...pending, aheadCents: -9000 }, history, '2026-12-10')).toBe(-9000);
		expect(remainingCents({ ...pending, aheadCents: -2000 }, history, '2026-12-10')).toBe(-7000);
	});
});

describe('how the proposal is explained', () => {
	const flows = [
		{ date: '2024-12-31', amountCents: -3000, label: 'Régularisation' },
		{ date: '2025-06-15', amountCents: -12000, label: 'Assurance' },
		{ date: '2025-12-10', amountCents: -1000, label: 'Abonnement' },
		{ date: '2025-03-01', amountCents: -5000, label: 'Avant la date' },
		{ date: '2024-07-01', amountCents: -2000, label: 'Assurance' }
	];
	const history = { flows, years: [2025, 2024] };
	const cutoff = '2026-05-10';

	it('lists the operations of past years booked after the same date, with their weight', () => {
		const shares = remainderShares(flows, cutoff, history.years, 'previous');
		expect(shares.map((s) => [s.year, s.flow.label])).toEqual([
			[2025, 'Assurance'],
			[2025, 'Abonnement'],
			[2024, 'Régularisation'],
			[2024, 'Assurance']
		]);
		// Weights 5 and 3 out of 8
		expect(Math.round(shares[0]!.cents)).toBe(-7500);
		expect(Math.round(shares[3]!.cents)).toBe(-750);
	});

	it.each(['previous', 'smoothed'] as const)('adds up to the expected remainder (%s)', (mode) => {
		const total = remainderShares(flows, cutoff, history.years, mode).reduce(
			(sum, share) => sum + share.cents,
			0
		);
		expect(Math.round(total)).toBe(expectedRemainder(flows, cutoff, history.years, mode));
	});

	it('gives the figure of remainingCents, whatever the rule', () => {
		const cases = [
			{ ...pending, aheadCents: 0 },
			{ ...pending, aheadCents: -9000 },
			{ ...pending, aheadCents: -100 },
			{ ...pending, actualCents: 0, typedCents: -22500 }
		];
		for (const entry of cases) {
			for (const used of [history, noHistory]) {
				expect(explainRemainder(entry, used, cutoff, []).proposedCents).toBe(
					remainingCents(entry, used, cutoff)
				);
			}
		}
	});

	it('names the rule that applied', () => {
		expect(explainRemainder(pending, history, cutoff, []).basis).toBe('history');
		expect(explainRemainder(pending, noHistory, cutoff, []).basis).toBe('budget');
		expect(explainRemainder({ ...pending, budgetCents: null }, noHistory, cutoff, []).basis).toBe(
			'none'
		);
		expect(explainRemainder({ ...pending, typedCents: -90000 }, history, cutoff, []).basis).toBe(
			'typed'
		);
		expect(explainRemainder(pending, noHistory, cutoff, []).shares).toEqual([]);
	});

	it('keeps the entries dated ahead only when they exceed the estimate', () => {
		const ahead = [{ date: '2026-12-31', amountCents: -90000 }];
		const kept = explainRemainder({ ...pending, aheadCents: -90000 }, noHistory, cutoff, ahead);
		expect(kept).toMatchObject({ aheadKept: true, proposedCents: -90000 });
		const covered = explainRemainder({ ...pending, aheadCents: -100 }, noHistory, cutoff, ahead);
		expect(covered).toMatchObject({ aheadKept: false, proposedCents: -60000 });
	});
});

describe('taking over a past year', () => {
	const fec = [
		'JournalCode\tEcritureNum\tEcritureDate\tCompteNum\tCompteLib\tDebit\tCredit',
		'VT\t1\t20250310\t706000\tStages\t0,00\t100,00',
		'VT\t1\t20250310\t411000\tClients\t100,00\t0,00',
		'VT\t2\t20250310\t706000\tStages\t0,00\t50,00',
		'CL\t9\t20251231\t706000\tStages\t150,00\t0,00',
		'CL\t9\t20251231\t120000\tRésultat\t0,00\t150,00'
	].join('\n');

	it('reads the accounting entries file, without the closing entry', () => {
		expect(readPastAccounts(fec, 2025)).toEqual({
			dated: true,
			rows: [{ date: '2025-03-10', accountCode: '706000', label: 'Stages', amountCents: 15000 }]
		});
		expect(() => readPastAccounts(fec, 2024)).toThrow('n’est pas de 2024');
	});

	it('reads yearly totals as the income statement prints them', () => {
		const balance = '﻿Compte;Libellé;Montant\n706;Ventes;1 000,00\n641;Salaires;600,00\n';
		expect(readPastAccounts(balance, 2024)).toEqual({
			dated: false,
			rows: [
				{ date: '2024-12-31', accountCode: '706', label: 'Ventes', amountCents: 100000 },
				{ date: '2024-12-31', accountCode: '641', label: 'Salaires', amountCents: -60000 }
			]
		});
		expect(() => readPastAccounts('Compte;Libellé;Montant\n512;Banque;1\n', 2024)).toThrow('512');
		expect(() => readPastAccounts('Compte;Libellé;Montant\n', 2024)).toThrow('Aucune');
	});
});

describe('treasury curves', () => {
	it('goes back before every account was followed, internal transfers aside', () => {
		const known = [
			{ date: '2026-01-03', balanceCents: 1000 },
			{ date: '2026-01-04', balanceCents: 900 }
		];
		const outside = [
			{ date: '2026-01-02', amountCents: 300 },
			{ date: '2026-01-03', amountCents: -50 }
		];
		expect(
			extendHistory(known, outside, '2026-01-01').map((p) => [p.date, p.balanceCents])
		).toEqual([
			['2026-01-01', 750],
			['2026-01-02', 1050],
			['2026-01-03', 1000],
			['2026-01-04', 900]
		]);
		expect(extendHistory(known, outside, '2026-01-03')).toBe(known);
	});

	const history = [
		{ date: '2025-12-31', balanceCents: 100 },
		{ date: '2026-01-30', balanceCents: 110 },
		{ date: '2026-01-31', balanceCents: 120 },
		{ date: '2026-02-14', balanceCents: 200 }
	];

	it('keeps the balance brought forward and each month end', () => {
		expect(yearCurve(history, 2026).map((p) => [p.x, p.balanceCents])).toEqual([
			[0, 100],
			[1, 120],
			[1.5, 200]
		]);
		expect(monthPosition('2026-12-31')).toBe(12);
	});

	it('ends the forecast where expected, even without a past year', () => {
		const ahead = forecastCurve(history, 500);
		expect(ahead[0]).toMatchObject({ x: 1.5, balanceCents: 200 });
		expect(ahead.at(-1)).toMatchObject({ date: '2026-12-31', balanceCents: 500 });
	});

	it('rounds the line without going beyond the points', () => {
		const path = smoothPath([
			[0, 0],
			[30, 0],
			[60, 90]
		]);
		expect(path.startsWith('M0,0C')).toBe(true);
		// A flat stretch stays flat
		expect(path).toContain('C10,0 20,0 30,0');
		expect(smoothPath([])).toBe('');
	});
});

describe('a typed remainder', () => {
	const typed = { remainingCents: -5000, actualCents: -10000 };
	it('shrinks by what is booked afterwards, without turning around', () => {
		expect(correctedRemaining(typed, -10000)).toBe(-5000);
		expect(correctedRemaining(typed, -12000)).toBe(-3000);
		expect(correctedRemaining(typed, -20000)).toBe(0);
		expect(correctedRemaining(typed, -9000)).toBe(-5000);
		expect(correctedRemaining({ remainingCents: 0, actualCents: 100 }, 900)).toBe(0);
	});
});
