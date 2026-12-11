import { describe, expect, it } from 'vitest';
import {
	balanceHistory,
	guessMethod,
	matchesPattern,
	matchesSearch,
	bestRule,
	loanSplit,
	newLines,
	cites,
	groupings,
	hintFor,
	rankCandidates,
	rankLines,
	obviousMatches,
	pairTransfers,
	suggest,
	suggestPattern,
	sumHistories,
	type Candidate
} from '#lib/domain/bank';
import { projectBalance, dateTicks, niceTicks } from '#lib/domain/chart';
import { parseOfx } from '#lib/domain/ofx';
import { statement } from '../fixtures/ofx';

describe('OFX statements', () => {
	const file = statement({
		balance: '1200.50',
		lines: [['A1', '20270302', '-100.00', 'PRLV SEPA Station &amp; Cie', ' - REF 1']]
	});

	it('reads accounts, balance and operations without closing tags', () => {
		expect(parseOfx(file)).toEqual([
			{
				bankId: '99999',
				branchId: '00001',
				number: '00000000001',
				savings: false,
				start: '2027-03-01',
				balanceCents: 120050,
				balanceDate: '2027-03-31',
				lines: [
					{
						fitid: 'A1',
						date: '2027-03-02',
						amountCents: -10000,
						label: 'PRLV SEPA Station & Cie - REF 1',
						reference: ''
					}
				]
			}
		]);
	});

	it('refuses other files and other currencies', () => {
		expect(() => parseOfx('Date;Montant')).toThrow('OFX');
		expect(() => parseOfx(file.replace('<CURDEF>EUR', '<CURDEF>USD'))).toThrow('euros');
	});
});

const line = (fitid: string, label = 'REMISE CB', amountCents = 500) => ({
	fitid,
	date: '2027-03-02',
	amountCents,
	label,
	reference: ''
});

describe('duplicate operations', () => {
	it('keeps two identical operations of one file and ignores known identifiers', () => {
		expect(newLines([line('1'), line('2')], [])).toHaveLength(2);
		expect(newLines([line('1'), line('2')], [line('1')])).toEqual([line('2')]);
	});

	it('recognises an operation whose identifier changed', () => {
		expect(newLines([line('9')], [line('1')])).toEqual([]);
		expect(newLines([line('9'), line('8')], [line('1')])).toHaveLength(1);
	});
});

describe('balances', () => {
	it('walks back from the last balance, day by day', () => {
		const history = balanceHistory(1000, '2027-03-04', [
			{ date: '2027-03-02', amountCents: 100 },
			{ date: '2027-03-04', amountCents: -50 }
		]);
		expect(history.map((p) => p.balanceCents)).toEqual([1050, 1050, 1000]);
	});

	it('covers the whole statement for an account without operations', () => {
		expect(balanceHistory(10, '2027-03-03', [], '2027-03-01')).toHaveLength(3);
	});

	it('adds accounts only over their common period', () => {
		const total = sumHistories([
			[
				{ date: '2027-03-01', balanceCents: 1 },
				{ date: '2027-03-02', balanceCents: 2 }
			],
			[{ date: '2027-03-02', balanceCents: 10 }]
		]);
		expect(total).toEqual([{ date: '2027-03-02', balanceCents: 12 }]);
	});

	it('draws round graduations', () => {
		expect(niceTicks(0, 930)).toEqual([0, 250, 500, 750, 1000]);
	});
});

describe('date axis', () => {
	const firsts = Array.from(
		{ length: 36 },
		(_, i) => `${2025 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}-01`
	);

	it('spaces the labels so that they never pile up', () => {
		expect(dateTicks(firsts, 6).map((t) => t.label)).toEqual([
			'2025',
			'juil.',
			'2026',
			'juil.',
			'2027',
			'juil.'
		]);
		expect(dateTicks(firsts, 3).map((t) => t.label)).toEqual(['2025', '2026', '2027']);
		expect(dateTicks(firsts.slice(0, 3), 8).map((t) => t.label)).toEqual(['2025', 'févr.', 'mars']);
	});
});

describe('rules', () => {
	it('lets a star stand for any text, in order', () => {
		expect(matchesPattern('REM DE 10 CHEQUE(S)', 'rem de * cheque')).toBe(true);
		expect(matchesPattern('CHEQUE REM DE', 'rem de * cheque')).toBe(false);
	});

	it('prefers the rule whose minimum amount is reached', () => {
		const rules = [
			{ pattern: 'shipyard', minCents: 0 },
			{ pattern: 'shipyard', minCents: 200000 }
		];
		const found = (amountCents: number) =>
			bestRule({ label: 'CB SHIPYARD', amountCents }, rules)?.minCents;
		expect(found(-5000)).toBe(0);
		expect(found(-250000)).toBe(200000);
	});

	it('splits a loan instalment only when the figures add up', () => {
		const label = 'ECHEANCE PRET DONT CAP 137,80 ASS. 0,00E INT. 1,93 COM. 0,00E';
		expect(loanSplit(label, -13973)).toEqual({ capitalCents: 13780, interestCents: 193 });
		expect(loanSplit(label, -14000)).toBeNull();
	});
});

describe('projection', () => {
	const day = (date: string, balanceCents: number) => ({ date, balanceCents });

	it('adds what past years did on average until the end of the year', () => {
		const history = [
			day('2025-12-30', 100),
			day('2025-12-31', 160),
			day('2026-12-30', 500),
			day('2026-12-31', 520),
			day('2027-12-30', 900)
		];
		const { points, years } = projectBalance(history);
		expect(years).toEqual([2026, 2025]);
		expect(points).toEqual([day('2027-12-30', 900), day('2027-12-31', 940)]);
	});

	it('projects nothing without a past year', () => {
		expect(projectBalance([day('2027-03-01', 1)]).points).toEqual([]);
	});
});

describe('search', () => {
	it('ignores case, accents and word order', () => {
		expect(matchesSearch('VIR Café du Port carburant', 'carburant cafe')).toBe(true);
		expect(matchesSearch('VIR Café du Port', 'cafe gazole')).toBe(false);
	});
});

describe('matching', () => {
	const bill: Candidate = {
		key: 'purchase:1',
		name: 'Station du port Essence',
		amountCents: -10000,
		date: '2027-03-01',
		paid: false
	};
	const debit = { id: 1, date: '2027-03-05', amountCents: -10000, label: 'VIR STATION DU PORT' };

	it('proposes the same amount in the same direction', () => {
		expect(suggest(debit, [bill]).map((c) => c.key)).toEqual(['purchase:1']);
		expect(suggest({ ...debit, amountCents: 10000 }, [bill])).toEqual([]);
		expect(suggest(debit, [{ ...bill, paid: true, date: '2027-01-01' }])).toEqual([]);
	});

	it('accepts a few cents of difference only for a named supplier', () => {
		const close = { ...debit, amountCents: -9995 };
		expect(suggest(close, [bill]).map((c) => c.difference)).toEqual([5]);
		expect(suggest({ ...close, label: 'VIR INCONNU' }, [bill])).toEqual([]);
		expect(suggest({ ...debit, amountCents: -10050 }, [bill])).toEqual([]);
		expect(obviousMatches([close], [bill])).toEqual([]);
	});

	it('proposes invoices of the supplier that are paid together', () => {
		const other = { ...bill, key: 'purchase:2', amountCents: -4000 };
		const third = { ...bill, key: 'purchase:3', amountCents: -777 };
		const found = groupings({ ...debit, amountCents: -14000 }, [bill, other, third]);
		expect(found.map((g) => g.items.map((i) => i.key))).toEqual([['purchase:1', 'purchase:2']]);
		expect(
			groupings({ ...debit, label: 'VIR INCONNU', amountCents: -14000 }, [bill, other])
		).toEqual([]);
	});

	it('never mixes a refund with invoices to reach the amount', () => {
		const refund = { ...bill, key: 'purchase:4', amountCents: 4000 };
		expect(groupings({ ...debit, amountCents: -6000 }, [bill, refund])).toEqual([]);
	});

	it('tells the list what may settle an operation', () => {
		expect(hintFor(debit, [bill])).toEqual({ kind: 'exact', text: bill.name });
		expect(hintFor({ ...debit, amountCents: -9995 }, [bill])?.kind).toBe('near');
		const other = { ...bill, key: 'purchase:2', amountCents: -4000 };
		expect(hintFor({ ...debit, amountCents: -14000 }, [bill, other])?.kind).toBe('group');
		expect(hintFor({ ...debit, amountCents: -777 }, [bill, other])).toBeNull();
	});

	it('ranks every candidate of the right direction for a choice by hand', () => {
		const far = {
			...bill,
			key: 'purchase:2',
			name: 'Autre',
			amountCents: -300,
			date: '2020-01-01'
		};
		const incoming = { ...bill, key: 'sale:1', amountCents: 10000 };
		const ranked = rankCandidates(debit, [far, incoming, bill]);
		expect(ranked.map((c) => c.key)).toEqual(['purchase:1', 'purchase:2']);
		expect(ranked[0]!.named).toBe(true);
	});

	it('is obvious only when named and wanted by a single line', () => {
		expect(obviousMatches([debit], [bill])).toEqual([{ lineId: 1, key: 'purchase:1' }]);
		expect(obviousMatches([debit, { ...debit, id: 2 }], [bill])).toEqual([]);
		expect(obviousMatches([{ ...debit, label: 'VIR INCONNU' }], [bill])).toEqual([]);
		// Neither part of a word nor a common word identifies a supplier
		expect(obviousMatches([{ ...debit, label: 'VIR STATIONNEMENT DU' }], [bill])).toEqual([]);
	});

	it('ties an operation to an invoice by the number repeated in the label', () => {
		const numbered = { ...bill, name: 'Fournisseur sans rapport', refs: ['F-2027-0456'] };
		const line = { ...debit, label: 'VIR SEPA FACT F2027-0456' };
		expect(suggest(line, [numbered]).map((c) => c.cited)).toEqual([true]);
		expect(obviousMatches([line], [numbered])).toEqual([{ lineId: 1, key: 'purchase:1' }]);
		// A number that is too short to mean anything ties nothing
		expect(cites('VIR 12 34', ['12'])).toBe(false);
		// The number also allows the few cents of difference
		expect(suggest({ ...line, amountCents: -9995 }, [numbered]).map((c) => c.difference)).toEqual([
			5
		]);
	});

	it('does not offer an old open invoice for its amount alone', () => {
		const old = { ...bill, date: '2026-01-01', issued: '2026-01-01' };
		expect(suggest({ ...debit, label: 'VIR INCONNU' }, [old])).toEqual([]);
		expect(suggest(debit, [old]).map((c) => c.key)).toEqual(['purchase:1']);
		// The manual list still shows it
		expect(rankCandidates({ ...debit, label: 'VIR INCONNU' }, [old])).toHaveLength(1);
	});

	it('puts first what the dates and the due date support', () => {
		const onTime = { ...bill, key: 'purchase:2', name: 'Autre', dueDate: '2027-03-05' };
		const early = { ...bill, key: 'purchase:3', name: 'Autre', dueDate: '2027-06-30' };
		const line = { ...debit, label: 'VIR INCONNU' };
		expect(suggest(line, [early, onTime]).map((c) => c.key)).toEqual(['purchase:2', 'purchase:3']);
		const paidTheSameDay = { ...bill, key: 'purchase:4', paid: true, date: '2027-03-05' };
		expect(suggest(debit, [bill, paidTheSameDay])[0]!.key).toBe('purchase:4');
	});

	it('puts first the bank operations that name the supplier or the invoice', () => {
		const lines = [
			{ id: 1, date: '2027-03-01', amountCents: -10000, label: 'PRLV AUTRE' },
			{ id: 2, date: '2027-03-20', amountCents: -10000, label: 'VIR STATION DU PORT' },
			{ id: 3, date: '2027-03-25', amountCents: -10000, label: 'VIR FACT F-2027-0456' }
		];
		const expense = { name: 'Station du port', refs: ['F-2027-0456'], date: '2027-03-01' };
		expect(rankLines(expense, lines).map((l) => l.id)).toEqual([3, 2, 1]);
	});

	it('proposes the part of a label that comes back every month', () => {
		expect(suggestPattern('PRLV SEPA FOURNISSEUR REF 123 MARS')).toBe('PRLV SEPA FOURNISSEUR REF');
		expect(suggestPattern('050327 CB****1234 BOUTIQUE')).toBe('BOUTIQUE');
		expect(suggestPattern('123456')).toBe('123456');
	});

	it('recognises labels and payment methods', () => {
		expect(matchesPattern('Prélèvement  Énergie', 'prelevement energie')).toBe(true);
		expect(guessMethod('PRLV SEPA X')).toBe('DIRECT_DEBIT');
		expect(guessMethod('050327 CB****1234 SHOP')).toBe('CARD');
		expect(guessMethod('CHEQUE 123')).toBe('CHEQUE');
		expect(guessMethod('VIR X')).toBe('TRANSFER');
	});
});

describe('pairTransfers', () => {
	const line = (id: number, accountId: number, date: string, amountCents: number) => ({
		id,
		accountId,
		date,
		amountCents
	});

	it('pairs a debit with the credit of the same amount on another account', () => {
		const pairs = pairTransfers([
			line(1, 1, '2027-03-01', -50000),
			line(2, 2, '2027-03-02', 50000),
			line(3, 2, '2027-03-09', 50000)
		]);
		expect(pairs.map(({ debit, credit }) => [debit.id, credit.id])).toEqual([[1, 2]]);
	});

	it('never pairs two lines of one account or a credit twice', () => {
		const pairs = pairTransfers([
			line(1, 1, '2027-03-01', -1000),
			line(2, 1, '2027-03-01', 1000),
			line(3, 1, '2027-03-02', -1000),
			line(4, 2, '2027-03-02', 1000)
		]);
		expect(pairs.map(({ debit, credit }) => [debit.id, credit.id])).toEqual([[1, 4]]);
	});
});
