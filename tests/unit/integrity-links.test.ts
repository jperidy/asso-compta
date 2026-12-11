import { describe, expect, it } from 'vitest';
import { linkRef } from '#lib/domain/integrity';

describe('integrity references', () => {
	it('points to the page of the record', () => {
		expect(linkRef('dépense 94')).toEqual([{ text: 'dépense 94', href: '/depenses/94' }]);
		expect(linkRef('facture 7')).toEqual([{ text: 'facture 7', href: '/ventes/7' }]);
		expect(linkRef('convention 3')).toEqual([{ text: 'convention 3', href: '/conventions/3' }]);
		expect(linkRef('le 2026-08-13')).toEqual([{ text: 'le 2026-08-13', href: '/caisse' }]);
	});

	it('splits a group of expenses into one link each', () => {
		expect(linkRef('dépenses 94, 95').map((part) => part.href)).toEqual([
			'/depenses/94',
			'/depenses/95'
		]);
	});

	it('leaves a reference with no page as plain text', () => {
		expect(linkRef('écriture 2026-12')).toEqual([{ text: 'écriture 2026-12' }]);
	});
});
