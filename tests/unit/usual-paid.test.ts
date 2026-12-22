import { describe, expect, it } from 'vitest';
import { usualPaid } from '#lib/domain/payments';
import { documentCategories } from '#lib/domain/sales';

describe('usual payment state of a new expense', () => {
	it('says nothing without enough history', () => {
		expect(usualPaid([true, true, true])).toBe('');
	});

	it('follows the majority of the recent expenses', () => {
		expect(usualPaid([true, true, true, false, true])).toBe('yes');
		expect(usualPaid([false, false, true, false, false, false])).toBe('no');
	});

	it('says nothing on a tie', () => {
		expect(usualPaid([true, false, true, false, true, false])).toBe('');
	});
});

describe('categories offered on a quote or an invoice', () => {
	const categories = [
		{ id: 1, accountCode: '706' },
		{ id: 2, accountCode: '707' },
		{ id: 3, accountCode: '754' },
		{ id: 4, accountCode: '7541' },
		{ id: 5, accountCode: '7611' }
	];

	it('keeps sales of services, goods and side products only', () => {
		expect(documentCategories(categories).map((c) => c.id)).toEqual([1, 2]);
	});

	it('keeps the category an existing document already has', () => {
		expect(documentCategories(categories, 4).map((c) => c.id)).toEqual([1, 2, 4]);
	});
});

describe('closing steps', () => {
	const item = (id: string, ok: boolean, kind?: 'required' | 'advisory' | 'info') => ({
		id,
		label: id,
		ok,
		detail: '',
		href: '/',
		kind
	});

	it('only required steps block the closing', async () => {
		const { blocking } = await import('#lib/domain/closing');
		const items = [
			item('a', true),
			item('b', false, 'advisory'),
			item('c', false, 'info'),
			item('d', false)
		];
		expect(blocking(items).map((i) => i.id)).toEqual(['d']);
	});

	it('points to the first step not done, skipping reminders', async () => {
		const { nextStep } = await import('#lib/domain/closing');
		const items = [
			item('a', true),
			item('m', false, 'info'),
			item('b', false, 'advisory'),
			item('c', false)
		];
		expect(nextStep(items)?.id).toBe('b');
		expect(nextStep([item('a', true), item('m', true, 'info')])).toBeUndefined();
	});
});
