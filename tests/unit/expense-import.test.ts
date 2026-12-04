import { describe, expect, it } from 'vitest';
import { decodeText, parseCsv } from '#lib/domain/csv';
import { parseExpenseExport } from '#lib/domain/expense-import';

const header =
	'Numéro;Date;Montant;Tiers;Catégories;Sous-catégorie;Mode paiement;Ref. Paiement;Commentaire';

const parse = (lines: string[], bank?: string) =>
	parseExpenseExport([header, ...lines].join('\r\n'), '2027-06-01', bank);

describe('CSV reading', () => {
	it('handles quotes and legacy encodings', () => {
		expect(parseCsv('a;"b;""c""";d\r\n\r\ne;;\n')).toEqual([
			['a', 'b;"c"', 'd'],
			['e', '', '']
		]);
		expect(decodeText(new Uint8Array([0xe9]))).toBe('é');
	});
});

describe('expense export', () => {
	it('reads paid, unpaid, upcoming and refused lines', () => {
		const { expenses, rejected } = parse([
			'0;05/01/2027;-17,50;Papeterie;Frais;bureau;Virement;07/01/27;F1',
			'1;05/01/2027;-10,00;Papeterie;Frais;bureau;Virement;07/012027;F2',
			'2;05/01/2027;-10,00;;Frais;bureau;Prélèvement;31/12/2027;F3',
			'3;05/01/2027;10,00;Papeterie;Frais;bureau;Virement;;F4'
		]);
		expect(expenses[0]).toMatchObject({
			amountCents: 1750,
			paymentDate: '2027-01-07',
			paymentMethod: 'TRANSFER',
			group: 'Frais / bureau',
			needsReview: false
		});
		expect(expenses[1]).toMatchObject({ paymentDate: null, needsReview: true });
		expect(expenses[2]).toMatchObject({ paymentDate: null, dueDate: '2027-12-31' });
		expect(rejected).toHaveLength(1);
	});

	it('applies the bank reconciliation', () => {
		const bank = [
			'Ligne;Date de paiement proposée;Résultat',
			'0;09/01/2027;trouvé',
			'1;;espèces',
			'2;;non trouvé'
		].join('\n');
		const { expenses } = parse(
			[
				'0;05/01/2027;-1,00;A;F;x;Virement;;a',
				'1;05/01/2027;-1,00;A;F;x;Espèce;;b',
				'2;05/01/2027;-1,00;A;F;x;Virement;06/01/2027;c'
			],
			bank
		);
		expect(expenses.map((e) => e.paymentDate)).toEqual(['2027-01-09', '2027-01-05', null]);
	});

	it('refuses a file with missing columns', () => {
		expect(() => parseExpenseExport('a;b\n1;2', '2027-01-01')).toThrow(/manquantes/);
	});
});
