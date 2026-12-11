import { describe, expect, it } from 'vitest';
import { parseOpeningCsv } from '#lib/domain/opening';

describe('parseOpeningCsv', () => {
	it('reads one row per side of each account', () => {
		const rows = parseOpeningCsv(
			'Compte;Libellé;Débit;Crédit\n512;Banque;1 000,50;\n401;Fournisseurs;;250\n'
		);
		expect(rows).toEqual([
			{ accountCode: '512', label: 'Banque', side: 'debit', cents: 100050 },
			{ accountCode: '401', label: 'Fournisseurs', side: 'credit', cents: 25000 }
		]);
	});

	it('explains what is wrong', () => {
		expect(() => parseOpeningCsv('A;B\n1;2')).toThrow('Colonnes attendues');
		expect(() => parseOpeningCsv('Compte;Libellé;Débit;Crédit\nxx;a;1;')).toThrow('Ligne 2');
		expect(() => parseOpeningCsv('Compte;Libellé;Débit;Crédit\n512;a;abc;')).toThrow('montant');
		expect(() => parseOpeningCsv('Compte;Libellé;Débit;Crédit\n512;a;;')).toThrow('aucun solde');
	});
});
