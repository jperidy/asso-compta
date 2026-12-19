import { describe, expect, it } from 'vitest';
import { readWorkbook, writeWorkbook } from '#lib/server/exports/xlsx';

describe('workbooks', () => {
	it('reads back what it writes, holes, accents and markup characters included', () => {
		const bytes = writeWorkbook([
			{
				name: 'Inventaire',
				header: ['Numéro', 'Libellé', 'Valeur'],
				money: [2],
				rows: [
					{ cells: ['445023', 'Voile <grand> & « spi »', 576.5] },
					{ tone: 'added', cells: ['', null, 12] }
				]
			},
			{ name: 'Autre', header: ['A'], rows: [] }
		]);
		expect(readWorkbook(bytes)).toEqual([
			['Numéro', 'Libellé', 'Valeur'],
			['445023', 'Voile <grand> & « spi »', '576.5'],
			['', '', '12']
		]);
	});

	it('refuses a file that is not a workbook', () => {
		expect(() => readWorkbook(new TextEncoder().encode('Référence;Libellé'))).toThrow('Excel');
	});
});
