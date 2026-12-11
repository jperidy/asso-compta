import { describe, expect, it } from 'vitest';
import {
	action,
	files,
	hundredths,
	optionalCount,
	optionalHundredths,
	pastDate,
	percent,
	parse,
	required,
	values
} from '#lib/server/forms';
import { BusinessError } from '#lib/server/errors';
import { formats, isIban, matches } from '#lib/domain/validation';
import { readLines } from '#lib/server/sale-form';

const form = (entries: [string, string][]) => {
	const data = new FormData();
	for (const [key, value] of entries) data.append(key, value);
	return data;
};

const event = (data: FormData) =>
	({ request: new Request('http://localhost', { method: 'POST', body: data }) }) as never;

describe('form helpers', () => {
	it('parses typed fields', () => {
		const data = form([
			['name', ' A '],
			['amount', '3,5'],
			['count', ' 4 ']
		]);
		expect(parse({ name: required, amount: hundredths, count: optionalCount }, data)).toEqual({
			name: 'A',
			amount: 350,
			count: 4
		});
		expect(files(data, 'name')).toEqual([]);
	});

	it('never echoes passwords back', () => {
		expect(
			values(
				form([
					['password', 'secret'],
					['email', 'a']
				])
			)
		).toEqual({ email: 'a' });
	});

	it('turns validation and business errors into messages', async () => {
		const invalid = await action(async (data) => parse({ amount: hundredths }, data))(
			event(form([['amount', 'x']]))
		);
		expect(invalid).toMatchObject({ status: 400, data: { values: { amount: 'x' } } });
		const refused = await action(async () => {
			throw new BusinessError('Non');
		})(event(form([])));
		expect(refused).toMatchObject({ data: { message: 'Non' } });
		await expect(
			action(async () => {
				throw new Error('bug');
			})(event(form([])))
		).rejects.toThrow('bug');
	});

	it('reads quote lines and skips blank ones', () => {
		const line = (
			designation: string,
			quantity: string,
			price: string,
			axis = '3'
		): [string, string][] => [
			['designation', designation],
			['quantity', quantity],
			['unit', 'forfait'],
			['unitPrice', price],
			['lineAxis', axis]
		];
		const data = form([...line('Stage', '2', '10'), ...line('', '', '', '')]);
		expect(readLines(data)).toEqual([
			{
				designation: 'Stage',
				quantityHundredths: 200,
				unit: 'forfait',
				unitPriceCents: 1000,
				axisValueId: 3
			}
		]);
		expect(() => readLines(form(line('Stage', '', '10')))).toThrow(/Ligne 1/);
	});
});

describe('field formats', () => {
	it('refuses what is not a number instead of ignoring it', () => {
		for (const value of ['dsfsdf', '-1', '0', '1,5']) {
			expect(optionalCount.safeParse(value).success, value).toBe(false);
		}
		expect(optionalCount.parse('')).toBeNull();
		expect(optionalHundredths.safeParse('abc').success).toBe(false);
		expect(percent.safeParse('101').success).toBe(false);
		expect(pastDate.safeParse('2999-01-01').success).toBe(false);
	});

	it('checks identifiers', () => {
		expect(matches('siret', '123 456 789 00012')).toBe(true);
		expect(matches('siret', '123')).toBe(false);
		expect(matches('phone', '+33 (0)2 98 00 00 00')).toBe(true);
		expect(matches('zip', '2968')).toBe(false);
		expect(matches('ape', '93.12Z')).toBe(true);
		expect(isIban('FR14 2004 1010 0505 0001 3M02 606')).toBe(true);
		expect(isIban('FR14 2004 1010 0505 0001 3M02 607')).toBe(false);
		for (const format of Object.values(formats)) {
			expect(() => new RegExp(format.pattern, 'v')).not.toThrow();
		}
	});
});
