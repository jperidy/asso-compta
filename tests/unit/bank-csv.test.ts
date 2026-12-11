import { describe, expect, it } from 'vitest';
import { parseBankCsv } from '#lib/domain/bank-csv';

describe('parseBankCsv', () => {
	it('reads a signed amount column with french dates', () => {
		const lines = parseBankCsv(
			'Date;Libellé;Montant\n02/03/2027;REMISE CB;250,00\n05/03/2027;FRAIS;-12,50'
		);
		expect(lines.map((l) => [l.date, l.amountCents, l.label])).toEqual([
			['2027-03-02', 25000, 'REMISE CB'],
			['2027-03-05', -1250, 'FRAIS']
		]);
	});

	it('combines debit and credit columns', () => {
		const lines = parseBankCsv(
			'Date;Libellé;Débit;Crédit\n2027-03-02;A;;10,00\n2027-03-03;B;4,00;'
		);
		expect(lines.map((l) => l.amountCents)).toEqual([1000, -400]);
	});

	it('gives identical lines distinct stable identifiers', () => {
		const content = 'Date,Libellé,Montant\n2027-03-02,PAIN,-2.00\n2027-03-02,PAIN,-2.00';
		const [a, b] = parseBankCsv(content);
		expect(a!.fitid).not.toBe(b!.fitid);
		expect(parseBankCsv(content)[0]!.fitid).toBe(a!.fitid);
	});

	it('explains what is wrong', () => {
		expect(() => parseBankCsv('Foo;Bar\n1;2')).toThrow('Colonnes attendues');
		expect(() => parseBankCsv('Date;Libellé;Montant\nhier;A;1')).toThrow('Ligne 2');
		expect(() => parseBankCsv('Date;Libellé;Montant\n')).toThrow('aucune opération');
	});
});
