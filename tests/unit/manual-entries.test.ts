import { describe, expect, it } from 'vitest';
import { accountNumber, manualLines, templates } from '#lib/domain/manual-entries';
import { carryForward } from '#lib/domain/closing';

const row = (accountCode: string, debitCents = 0, creditCents = 0) => ({
	accountCode,
	debitCents,
	creditCents
});
const empty = row('');

describe('manual entry lines', () => {
	it('keeps the filled lines of a balanced entry', () => {
		expect(manualLines([row('486', 800), empty, row('616', 0, 800)], [])).toEqual([
			row('486', 800),
			row('616', 0, 800)
		]);
	});

	it.each([
		['one line only', [row('486', 800)], 'au moins deux lignes'],
		['a gap', [row('486', 800), row('616', 0, 500)], 'il manque 3,00 € au crédit'],
		['both sides', [row('486', 800, 800), row('616', 0, 800)], 'un seul'],
		['no amount', [row('486'), row('616', 0, 800)], 'Ligne 1'],
		['no account', [row('', 800), row('616', 0, 800)], 'indiquez le compte'],
		['a negative amount', [row('486', -1), row('616', 0, -1)], 'négatif'],
		['the cash account', [row('53', 800), row('616', 0, 800)], 'page Espèces et chèques'],
		['the bank account', [row('512101', 800), row('616', 0, 800)], 'page Banque']
	])('refuses %s', (_name, rows, message) => {
		expect(() => manualLines(rows, [])).toThrow(message);
	});

	it('refuses an account a bank statement feeds, whatever its number', () => {
		expect(() => manualLines([row('5081', 1), row('768', 0, 1)], ['5081'])).toThrow('page Banque');
	});

	it('reads the number of a picked or typed account', () => {
		expect(accountNumber(' 486 Charges constatées d’avance')).toBe('486');
		expect(accountNumber('loyer')).toBe('');
	});

	it('proposes templates that leave one side to choose, the allocation apart', () => {
		for (const template of templates) {
			expect(Boolean(template.debit) && Boolean(template.credit)).toBe(
				template.id === 'affectation'
			);
		}
	});
});

describe('carry forward', () => {
	it('leaves the gifts in kind of class 8 behind', () => {
		expect(
			carryForward([
				{ accountCode: '864', netCents: 500 },
				{ accountCode: '875', netCents: -500 }
			])
		).toEqual([]);
	});
});
