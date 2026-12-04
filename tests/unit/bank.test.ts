import { describe, expect, it } from 'vitest';
import {
	balanceHistory,
	guessMethod,
	matchesPattern,
	matchesSearch,
	newLines,
	obviousMatches,
	suggest,
	suggestPattern,
	sumHistories,
	type Candidate
} from '#lib/domain/bank';
import { dateTicks, niceTicks } from '#lib/domain/chart';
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

	it('is obvious only when named and wanted by a single line', () => {
		expect(obviousMatches([debit], [bill])).toEqual([{ lineId: 1, key: 'purchase:1' }]);
		expect(obviousMatches([debit, { ...debit, id: 2 }], [bill])).toEqual([]);
		expect(obviousMatches([{ ...debit, label: 'VIR INCONNU' }], [bill])).toEqual([]);
		// Neither part of a word nor a common word identifies a supplier
		expect(obviousMatches([{ ...debit, label: 'VIR STATIONNEMENT DU' }], [bill])).toEqual([]);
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
