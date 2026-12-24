import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parseSalesExchange } from '#lib/domain/sales-import';
import { lineState } from '#lib/domain/bank';
import { db } from '#lib/server/db';
import * as bank from '#lib/server/services/bank';
import { collectionChecks } from '#lib/server/services/collection-checks';
import { linkAutomatically, linkChosen, proposals } from '#lib/server/services/payment-matching';
import { importSales } from '#lib/server/services/sales-import';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let accountId: number;

const orders = [
	'Commande;Date;Client;Email;Libellé;Quantité;Prix unitaire;Compte;Type;Début;Fin;Factures',
	'C1;01/03/2027;Alice;;Stage;1;100;706;stage;;;F1',
	'C1;01/03/2027;Alice;;Carte;1;75;706;cotisation;;;F1',
	'C2;02/03/2027;Bob;;Stage;1;50;706;stage;;;F2',
	'C3;02/03/2027;Carl;;Stage;1;50;706;stage;;;F3',
	'C4;01/03/2027;Dana;;Stage;1;125;706;stage;;;F4'
].join('\n');
const received = [
	'Commande;Facture;Date;Mode;Détail;Montant;Référence',
	'C1;F1;01/03/2027;Carte bancaire;;100;',
	'C1;F1;01/03/2027;Carte bancaire;;75;',
	'C2;F2;02/03/2027;Carte bancaire;;50;',
	'C3;F3;02/03/2027;Carte bancaire;;50;',
	'C4;F4;01/03/2027;Carte bancaire;;125;'
].join('\n');

const orders2 = [
	'Commande;Date;Client;Email;Libellé;Quantité;Prix unitaire;Compte;Type;Début;Fin;Factures',
	'V1;01/04/2027;Eve;;Stage;1;100;706;stage;;;G1',
	'V2;02/04/2027;Fred;;Stage;1;100;706;stage;;;G2'
].join('\n');
const received2 = [
	'Commande;Facture;Date;Mode;Détail;Montant;Référence',
	'V1;G1;01/04/2027;Chèque vacances;;100;',
	'V2;G2;02/04/2027;Chèque vacances;;100;'
].join('\n');

const credit = (fitid: string, date: string, amountCents: number, label: string) =>
	db().bankTransaction.create({ data: { accountId, fitid, date, amountCents, label } });

beforeAll(async () => {
	context = await freshDatabase();
	accountId = (
		await db().bankAccount.create({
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
		})
	).id;
	const { sales, payments } = parseSalesExchange(orders, received);
	await importSales(sales, payments, {
		system: 'Billetterie',
		fileNames: 'x',
		accounts: { '706': '706' }
	});
});
afterAll(() => context.dispose());

describe('matching payments to the bank', () => {
	it('links what is certain, proposes what is not, and leaves the rest', async () => {
		await credit('A', '2027-03-03', 17500, 'REMISE CB 123 - NB0002/1');
		await credit('B', '2027-03-03', 5000, 'REMISE CB 123 - NB0001/2');
		await credit('C', '2027-03-04', 9999, 'REMISE CB 123 - NB0001/3');
		const before = await proposals();
		expect(before.autoCount).toBe(1);
		expect(before.ambiguous).toHaveLength(1);
		expect(before.ambiguous[0]!.options).toHaveLength(2);
		expect(before.unmatched).toHaveLength(1);

		expect(await linkAutomatically(false)).toBe(1);
		const linked = await db().bankTransaction.findFirstOrThrow({
			where: { fitid: 'B' },
			include: { matches: true, payments: true }
		});
		expect(lineState(linked)).toBe('rapprochee');
		expect(linked.payments.map((payment) => payment.amountCents)).toEqual([5000]);
		expect(linked.payments[0]!.linkSource).toBe('AUTO');
		expect(await linkAutomatically(false)).toBe(0);
	});

	it('proposes to link by age what several groups could explain', async () => {
		expect((await proposals()).byAgeCount).toBe(1);
	});

	it('lets a person pick one of the groups, and refuses a wrong total', async () => {
		const [line] = (await proposals()).ambiguous;
		const [first, second] = line!.options;
		await expect(linkChosen(line!.line.id, [first![0]!.id, second![1]!.id])).rejects.toThrow(
			/total/
		);
		await linkChosen(
			line!.line.id,
			second!.map((payment) => payment.id)
		);
		await expect(
			linkChosen(
				line!.line.id,
				second!.map((payment) => payment.id)
			)
		).rejects.toThrow();
		expect((await proposals()).ambiguous).toEqual([]);
	});

	it('frees the payments when the link is undone', async () => {
		const line = await db().bankTransaction.findFirstOrThrow({ where: { fitid: 'B' } });
		await bank.undo(line.id);
		expect(await db().salesPayment.count({ where: { transactionId: line.id } })).toBe(0);
		expect(await db().bankMatch.count({ where: { transactionId: line.id } })).toBe(0);
		expect((await proposals()).autoCount).toBe(1);
	});

	it('keeps the rules away from a credit that settles imported payments', async () => {
		const income = (
			await db().category.findUniqueOrThrow({ where: { label: 'Prestations de services' } })
		).id;
		await bank.saveRule({ pattern: 'remise cb', categoryId: income, accountCode: '' });
		const settling = await db().bankTransaction.findFirstOrThrow({ where: { fitid: 'B' } });
		const stranger = await credit('Z', '2027-03-05', 7777, 'REMISE CB 999 - NB0001/9');
		const proposed = (await bank.ruleProposals()).map((proposal) => proposal.id);
		expect(proposed).not.toContain(settling.id);
		expect(proposed).toContain(stranger.id);
		await db().bankTransaction.delete({ where: { id: stranger.id } });
	});

	it('reports the gap and the payments still missing from the bank', async () => {
		const checks = await collectionChecks('2027-04-30');
		expect(
			checks.gaps.find((gap) => gap.method === 'CARD' && gap.month === '2027-03')
		).toMatchObject({
			paymentsCents: 40000,
			bankCents: 32499
		});
		expect(checks.overdueCount).toBe(3);
		expect(checks.duplicates).toEqual([]);
	});

	it('settles holiday vouchers with the issuer commission as a charge', async () => {
		const extra = parseSalesExchange(orders2, received2);
		await importSales(extra.sales, extra.payments, {
			system: 'Billetterie',
			fileNames: 'y',
			accounts: { '706': '706' }
		});
		const line = await credit('V', '2027-04-20', 19500, 'VIR DRFIP ILE DE FRANCE P 1 BDR 2');
		expect(await linkAutomatically()).toBeGreaterThanOrEqual(1);
		const linked = await db().bankTransaction.findUniqueOrThrow({
			where: { id: line.id },
			include: { payments: true }
		});
		expect(linked.payments.map((payment) => payment.amountCents)).toEqual([10000, 10000]);
		expect(linked.posted).toBe(true);
		const commission = await db().journalLine.findFirstOrThrow({
			where: { accountCode: '6278', entry: { sourceType: 'BANK', sourceId: line.id } }
		});
		expect(commission.debitCents).toBe(500);
		await bank.undo(line.id);
		expect(await db().salesPayment.count({ where: { transactionId: line.id } })).toBe(0);
		await db()
			.bankTransaction.delete({ where: { id: line.id } })
			.catch(() => undefined);
	});

	it('keeps batch payments and ignored remittances in the monthly gaps and reports them apart', async () => {
		const before = await collectionChecks('2027-04-30');
		const march = before.gaps.find((gap) => gap.method === 'CARD' && gap.month === '2027-03')!;
		const unlinked = await db().salesPayment.findFirstOrThrow({
			where: { method: 'CARD', transactionId: null, date: { startsWith: '2027-03' } }
		});
		await db().salesPayment.update({ where: { id: unlinked.id }, data: { linkSource: 'BATCH' } });
		const after = await collectionChecks('2027-04-30');
		const marchAfter = after.gaps.find((gap) => gap.method === 'CARD' && gap.month === '2027-03')!;
		expect(marchAfter.paymentsCents).toBe(march.paymentsCents);
		expect(after.batchPayments).toContainEqual({
			date: unlinked.date,
			amountCents: unlinked.amountCents
		});
		expect(after.facts.length).toBeGreaterThan(0);
	});
});
