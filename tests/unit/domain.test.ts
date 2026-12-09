import { searchAddresses } from '#lib/domain/address';
import { describe, expect, it } from 'vitest';
import { assertBalanced, transfer } from '#lib/domain/accounting';
import { guide, search } from '#lib/domain/assistant';
import { minimumPrice, priceCheck } from '#lib/domain/costing';
import { toCsv } from '#lib/domain/csv';
import { addDays, fiscalYearBounds, isIsoDate, today } from '#lib/domain/dates';
import { fecFileName, toFec, type FecRow } from '#lib/domain/fec';
import { parseHundredths, toDecimalString } from '#lib/domain/money';
import { incomeStatement } from '#lib/domain/reports';
import { formatNumber, formatQuantity, totals } from '#lib/domain/sales';

describe('money and dates', () => {
	it('parses French amounts and rejects the rest', () => {
		expect(parseHundredths('1 234,56 €')).toBe(123456);
		expect(parseHundredths('-0,1')).toBe(-10);
		expect(parseHundredths('12,345')).toBeNull();
		expect(parseHundredths('abc')).toBeNull();
		expect(toDecimalString(-105)).toBe('-1,05');
	});

	it('handles dates and fiscal years', () => {
		expect(isIsoDate('2027-02-29')).toBe(false);
		expect(isIsoDate('2028-02-29')).toBe(true);
		expect(addDays('2027-12-31', 1)).toBe('2028-01-01');
		expect(today(new Date('2026-12-31T23:30:00Z'))).toBe('2027-01-01');
		expect(fiscalYearBounds('2027-03-05', 1)).toEqual({
			label: '2027',
			startDate: '2027-01-01',
			endDate: '2027-12-31'
		});
		expect(fiscalYearBounds('2027-03-05', 9)).toEqual({
			label: '2026-2027',
			startDate: '2026-09-01',
			endDate: '2027-08-31'
		});
	});
});

describe('journal lines', () => {
	it('stays positive when the amount is a credit note', () => {
		const lines = transfer({ accountCode: '606' }, { accountCode: '401' }, -500);
		expect(lines[0]).toMatchObject({ debitCents: 0, creditCents: 500 });
		expect(lines[1]).toMatchObject({ debitCents: 500, creditCents: 0 });
		expect(() => assertBalanced(lines)).not.toThrow();
	});

	it('rejects unbalanced or empty entries', () => {
		expect(() => assertBalanced([])).toThrow();
		expect(() =>
			assertBalanced([
				{ accountCode: '1', debitCents: 2, creditCents: 0 },
				{ accountCode: '2', debitCents: 0, creditCents: 1 }
			])
		).toThrow();
	});
});

describe('quotes', () => {
	const lines = [22, 15, 15].map((price) => ({
		quantityHundredths: 7900,
		unitPriceCents: price * 100
	}));

	it('matches the totals of the reference workbook', () => {
		expect(totals(lines, 500)).toEqual({
			subtotalCents: 410800,
			discountCents: 20540,
			totalCents: 390260
		});
		expect(formatNumber('D', '2027', 13)).toBe('D2027-0013');
	});

	it('matches the minimum price method of the reference workbook', () => {
		const person = (rate: number, share: number, days: number) => ({
			hourlyCostCents: rate * 100,
			billedSharePercent: share,
			days,
			extraHours: 0
		});
		const price = minimumPrice(
			{
				staff: [
					person(28, 50, 2),
					person(21, 50, 2),
					person(17, 50, 2),
					person(17, 83, 2),
					person(17, 83, 2),
					person(28, 50, 1)
				],
				equipmentDays: 2,
				expensesCents: 0,
				subcontractingCents: 0
			},
			{
				hoursPerDayHundredths: 700,
				annualOverheadCents: 3000000,
				annualOtherCostsCents: 15000000,
				equipmentValueCents: 10000000,
				equipmentYears: 5,
				equipmentDaysPerYear: 100,
				marginBasisPoints: 1000
			}
		);
		expect(price).toMatchObject({
			directCents: 321349,
			overheadCents: 64270,
			costCents: 385619,
			marginCents: 38562,
			minimumCents: 424181
		});
		expect(priceCheck(price, totals(lines, 500), 79).level).toBe('low');
		expect(priceCheck({ ...price, costCents: 400000 }, totals(lines, 500), 79).level).toBe('loss');
		expect(priceCheck({ ...price, costCents: 1, minimumCents: 2 }, totals(lines, 0), 0).level).toBe(
			'ok'
		);
		expect(priceCheck({ ...price, minimumCents: 0 }, totals([], 0), 0).level).toBe('unknown');
	});
});

describe('quantities', () => {
	it('agrees units in number', () => {
		expect(formatQuantity(1000, 'participant')).toBe('10 participants');
		expect(formatQuantity(100, 'séance')).toBe('1 séance');
		expect(formatQuantity(250, 'demi-journée')).toBe('2,5 demi-journées');
		expect(formatQuantity(300, 'forfait')).toBe('3 forfait');
	});
});

describe('category assistant', () => {
	const category = (
		id: number,
		label: string,
		keywords: string,
		topic: string,
		isAsset = false
	) => ({
		id,
		label,
		keywords,
		topic,
		isAsset,
		explanation: ''
	});
	const list = [
		category(1, 'Carburant', 'essence,gazole', 'equipment'),
		category(2, 'Matériel (durable)', 'bateau', 'equipment', true),
		category(3, 'Assurances', 'prime', 'premises')
	];

	it('searches without accents', () => {
		expect(search(list, 'Essence du bateau').map((c) => c.id)).toEqual([1, 2]);
		expect(search(list, 'materiel')[0]?.id).toBe(2);
		expect(search(list, '')).toEqual([]);
	});

	it('matches the start of words only and ignores vague ones', () => {
		expect(search(list, 'port')).toEqual([]);
		expect(search([category(4, 'Matériel de transport', '', 'equipment')], 'port')).toEqual([]);
		expect(search([category(5, 'Frais bancaires', '', 'fees')], 'autres frais')).toEqual([]);
	});

	it('proposes assets for durable goods, whatever the amount', () => {
		expect(guide(list, 'equipment', true).map((c) => c.id)).toEqual([2]);
		expect(guide(list, 'equipment', false).map((c) => c.id)).toEqual([1]);
		expect(guide(list, 'premises', true).map((c) => c.id)).toEqual([3]);
	});
});

describe('exports', () => {
	const row: FecRow = {
		journal: 'AC',
		journalLabel: 'Achats',
		number: '1',
		date: '2027-01-05',
		accountCode: '6061',
		accountLabel: 'Fournitures',
		auxCode: '',
		auxLabel: '',
		pieceRef: '2027-0001',
		pieceDate: '2027-01-05',
		label: 'Plein\tbateau|port',
		debitCents: 1250,
		creditCents: 0,
		validDate: '2027-01-06'
	};

	it('writes the 18 legal FEC columns', () => {
		const content = toFec([row]);
		const [header, line] = content.split('\r\n');
		expect(header?.split('\t')).toHaveLength(18);
		expect(line?.split('\t')).toHaveLength(18);
		expect(line).toContain('20270105');
		expect(line).toContain('12,50\t0,00');
		expect(line).toContain('Plein bateau port');
		expect(fecFileName('777 629 387 00013', '2027-12-31')).toBe('777629387FEC20271231.txt');
	});

	it('neutralises spreadsheet formulas', () => {
		expect(toCsv(['a'], [['=1+1'], ['x;"y"'], [-3]])).toBe('﻿a\r\n\'=1+1\r\n"x;""y"""\r\n-3\r\n');
	});

	it('keeps negative amounts written as text numeric', () => {
		expect(toCsv(['a'], [['-12,50'], ['-0.5'], ['-abc'], ['-1+1']])).toBe(
			"﻿a\r\n-12,50\r\n-0.5\r\n'-abc\r\n'-1+1\r\n"
		);
	});

	it('computes a provisional result', () => {
		const statement = incomeStatement([
			{ accountCode: '606', accountLabel: '', debitCents: 400, creditCents: 0 },
			{ accountCode: '706', accountLabel: '', debitCents: 0, creditCents: 1000 }
		]);
		expect(statement.resultCents).toBe(600);
	});
});

describe('address search', () => {
	it('ignores short queries and maps the answer', async () => {
		const urls: string[] = [];
		const send = (async (url: string) => {
			urls.push(url);
			return Response.json({
				features: [{ properties: { label: 'L', name: '1 rue A', postcode: '29000', city: 'B' } }]
			});
		}) as typeof fetch;
		expect(await searchAddresses(' ab ', undefined, send)).toEqual([]);
		expect(await searchAddresses('1 rue', undefined, send)).toEqual([
			{ label: 'L', address: '1 rue A', zipCode: '29000', city: 'B' }
		]);
		expect(urls).toEqual(['https://data.geopf.fr/geocodage/search?q=1+rue&index=address&limit=5']);
		const failing = (async () => new Response(null, { status: 503 })) as typeof fetch;
		await expect(searchAddresses('1 rue', undefined, failing)).rejects.toThrow(/503/);
	});
});
