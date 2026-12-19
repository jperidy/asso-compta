import { describe, expect, it } from 'vitest';
import { movementOf, proposeMatch, readRegister } from '#lib/domain/register';

const columns = { reference: 'D', accountCode: 'A', label: 'B', date: 'G', amount: 'K' };
const row = (...cells: [number, string][]) => {
	const out: string[] = [];
	for (const [index, value] of cells) out[index] = value;
	return Array.from(out, (cell) => cell ?? '');
};

describe('the accountant’s register', () => {
	it('keeps the lines and leaves out titles and notes', () => {
		const { lines, skipped } = readRegister(
			[
				row([1, 'Je ne retrouve pas l’info']),
				row(
					[0, '21500000'],
					[1, 'CONTAINER  20 DRY'],
					[3, '445049'],
					[6, '17/05/2021'],
					[10, '2880']
				),
				row(
					[0, '21500000'],
					[1, 'SEXTANT'],
					[3, '566568'],
					[6, '25/06/2024'],
					[10, '1257.1099999999999']
				)
			],
			columns
		);
		expect(skipped).toBe(1);
		expect(lines).toEqual([
			{
				reference: '445049',
				accountCode: '21500000',
				label: 'CONTAINER 20 DRY',
				date: '2021-05-17',
				amountCents: 288000
			},
			{
				reference: '566568',
				accountCode: '21500000',
				label: 'SEXTANT',
				date: '2024-06-25',
				amountCents: 125711
			}
		]);
	});

	it('refuses a twice listed reference and a column that is not a letter', () => {
		const same = row([3, '1'], [6, '01/01/2020'], [10, '5']);
		expect(() => readRegister([same, same], columns)).toThrow('deux fois');
		expect(() => readRegister([], { ...columns, date: '7' })).toThrow('lettre');
	});
});

describe('matching a register line with a value', () => {
	const line = {
		reference: '1',
		accountCode: '21500000',
		label: 'Voile Fillao',
		date: '2013-05-02',
		amountCents: 100
	};
	it('needs the same date and amount, the account and the label choosing between twins', () => {
		expect(
			proposeMatch(line, [
				{ id: 1, accountCode: '2154', label: 'Autre', date: '2013-05-03', amountCents: 100 }
			])
		).toEqual({ id: null, confidence: 'none' });
		expect(
			proposeMatch(line, [
				{ id: 1, accountCode: '2154', label: 'Voile', date: '2013-05-02', amountCents: 100 }
			])
		).toEqual({ id: 1, confidence: 'exact' });
		const twins = [
			{ id: 1, accountCode: '2154', label: 'Coque', date: '2013-05-02', amountCents: 100 },
			{
				id: 2,
				accountCode: '2154',
				label: 'Voile Fillao neuve',
				date: '2013-05-02',
				amountCents: 100
			}
		];
		expect(proposeMatch(line, twins)).toEqual({ id: 2, confidence: 'exact' });
		expect(proposeMatch(line, [twins[0]!, { ...twins[0]!, id: 3 }]).confidence).toBe('probable');
	});
});

describe('what happened to a value over a fiscal year', () => {
	const year = { startDate: '2025-01-01', endDate: '2025-12-31' };
	const kept = { disposed: false, disposalDate: '', reason: '' };
	const gone = (disposalDate: string, reason = 'Rebut') => ({
		disposed: true,
		disposalDate,
		reason
	});

	it('tells an added value from one that left, in the year or before', () => {
		expect(movementOf({ date: '2020-01-01' }, [kept], year).kind).toBe('unchanged');
		expect(movementOf({ date: '2025-03-01' }, [kept], year).kind).toBe('added');
		expect(movementOf({ date: '2020-01-01' }, [gone('2025-06-10')], year)).toEqual({
			kind: 'removed',
			date: '2025-06-10',
			reason: 'Rebut'
		});
		expect(movementOf({ date: '2025-02-01' }, [gone('2025-06-10')], year).kind).toBe(
			'added-removed'
		);
		expect(movementOf({ date: '2020-01-01' }, [gone('2024-06-10')], year).kind).toBe(
			'removed-before'
		);
		expect(movementOf({ date: '2020-01-01' }, [gone('2026-02-01')], year).kind).toBe('unchanged');
	});

	it('says partly gone when only some items left, and keeps a missing date', () => {
		expect(movementOf({ date: '2020-01-01' }, [kept, gone('2025-06-10')], year).kind).toBe(
			'partly-removed'
		);
		expect(movementOf({ date: '2020-01-01' }, [gone('')], year)).toEqual({
			kind: 'removed',
			date: '',
			reason: 'Rebut'
		});
		expect(movementOf({ date: '2020-01-01' }, [], year).kind).toBe('unchanged');
	});
});
