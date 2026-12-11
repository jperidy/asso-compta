import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parseSalesExchange } from '#lib/domain/sales-import';
import { db } from '#lib/server/db';
import { undo } from '#lib/server/services/bank';
import { integrityReport } from '#lib/server/services/integrity';
import { linkChosen } from '#lib/server/services/payment-matching';
import { importSales } from '#lib/server/services/sales-import';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let lineId: number;

const orders = [
	'Commande;Date;Client;Email;Libellé;Quantité;Prix unitaire;Compte;Type;Début;Fin;Factures',
	'C1;01/03/2027;Alice;;Stage;1;120;706;stage;;;F1'
].join('\n');
const received = [
	'Commande;Facture;Date;Mode;Détail;Montant;Référence',
	'C1;F1;01/03/2027;Chèque;;120;'
].join('\n');

const balance = async (accountCode: string) => {
	const { _sum } = await db().journalLine.aggregate({
		where: { accountCode },
		_sum: { debitCents: true, creditCents: true }
	});
	return (_sum.debitCents ?? 0) - (_sum.creditCents ?? 0);
};

beforeAll(async () => {
	context = await freshDatabase();
	const account = await db().bankAccount.create({
		data: {
			bankId: '1',
			branchId: '1',
			number: '1',
			name: 'Compte',
			accountCode: '512',
			balanceCents: 0,
			balanceDate: '2027-01-01',
			knownSince: '2027-01-01'
		}
	});
	const { sales, payments } = parseSalesExchange(orders, received);
	await importSales(sales, payments, {
		system: 'Billetterie',
		fileNames: 'x',
		accounts: { '706': '706' }
	});
	lineId = (
		await db().bankTransaction.create({
			data: {
				accountId: account.id,
				fitid: 'R1',
				date: '2027-03-05',
				amountCents: 12000,
				label: 'REMISE CHEQUES'
			}
		})
	).id;
});
afterAll(() => context.dispose());

describe('cheques taken over from an outside tool', () => {
	it('waits in hand, then reaches the bank with the deposit line, and goes back when undone', async () => {
		expect(await balance('5112')).toBe(12000);
		expect(await balance('512')).toBe(0);
		await linkChosen(lineId, [(await db().salesPayment.findFirstOrThrow()).id]);
		expect(await balance('5112')).toBe(0);
		expect(await balance('512')).toBe(12000);
		expect((await integrityReport()).errors).toBe(0);
		await undo(lineId);
		expect(await balance('5112')).toBe(12000);
		expect(await balance('512')).toBe(0);
	});
});
