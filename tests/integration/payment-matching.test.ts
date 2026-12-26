import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parseSalesExchange } from '#lib/domain/sales-import';
import { lineState } from '#lib/domain/bank';
import { db } from '#lib/server/db';
import * as bank from '#lib/server/services/bank';
import { collectionChecks } from '#lib/server/services/collection-checks';
import {
	bookedTwiceList,
	linkAutomatically,
	linkChosen,
	linkCluster,
	holdVouchers,
	linkNearMiss,
	proposals,
	replaceBookedByLink,
	vouchersToHold
} from '#lib/server/services/payment-matching';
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

const balance = async (accountCode: string) => {
	const sums = await db().journalLine.aggregate({
		where: { accountCode },
		_sum: { debitCents: true, creditCents: true }
	});
	return (sums._sum.debitCents ?? 0) - (sums._sum.creditCents ?? 0);
};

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
		expect(await balance('5118')).toBe(20000);
		expect(await db().account.findUnique({ where: { code: '5118' } })).toMatchObject({
			label: 'Chèques-vacances à encaisser'
		});
		const bankBefore = await balance('512');
		const line = await credit('V', '2027-04-20', 19500, 'VIR DRFIP ILE DE FRANCE P 1 BDR 2');
		expect(await linkAutomatically()).toBeGreaterThanOrEqual(1);
		expect(await balance('5118')).toBe(0);
		expect((await balance('512')) - bankBefore).toBe(19500);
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
		expect(await balance('5118')).toBe(20000);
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

describe('transfers booked twice', () => {
	const orders3 = [
		'Commande;Date;Client;Email;Libellé;Quantité;Prix unitaire;Compte;Type;Début;Fin;Factures',
		'W1;05/05/2027;Gina Durand;;Don;1;80;706;stage;;;H1'
	].join('\n');
	const received3 = [
		'Commande;Facture;Date;Mode;Détail;Montant;Référence',
		'W1;H1;05/05/2027;Virement;;80;'
	].join('\n');

	it('proposes, then cancels the entry of the statement and links the payment that already booked the cash', async () => {
		const extra = parseSalesExchange(orders3, received3);
		await importSales(extra.sales, extra.payments, {
			system: 'Billetterie',
			fileNames: 'z',
			accounts: { '706': '706' }
		});
		const line = await credit('T1', '2027-05-05', 8000, 'VIR INST MR OU ME DURAND GINA DON');
		await bank.classify(line.id, [{ accountCode: '7541', amountCents: 8000 }]);
		const found = await bookedTwiceList();
		expect(found.map((item) => item.credit.id)).toEqual([line.id]);
		await replaceBookedByLink(line.id, found[0]!.payment.id);
		const after = await db().bankTransaction.findUniqueOrThrow({
			where: { id: line.id },
			include: { payments: true, matches: true }
		});
		expect(after.posted).toBe(false);
		expect(after.payments).toHaveLength(1);
		const income = await db().journalLine.findMany({
			where: { accountCode: '7541', entry: { sourceType: 'BANK', sourceId: line.id } }
		});
		expect(income.reduce((sum, row) => sum + row.creditCents - row.debitCents, 0)).toBe(0);
		expect(await bookedTwiceList()).toEqual([]);
	});
	it('also links a refund whose statement line was ignored, without any entry to cancel', async () => {
		const orders4 = [
			'Commande;Date;Client;Email;Libellé;Quantité;Prix unitaire;Compte;Type;Début;Fin;Factures',
			'X1;06/05/2027;Hugo Martin;;Stage;1;85,5;706;stage;;;K1'
		].join('\n');
		const received4 = [
			'Commande;Facture;Date;Mode;Détail;Montant;Référence',
			'X1;K1;06/05/2027;Virement;;-85,5;'
		].join('\n');
		const extra = parseSalesExchange(orders4, received4);
		await importSales(extra.sales, extra.payments, {
			system: 'Billetterie',
			fileNames: 'r',
			accounts: { '706': '706' }
		});
		const line = await credit('R1', '2027-05-06', -8550, 'VIR Martin hugo remboursement client');
		await bank.ignore(line.id);
		const found = await bookedTwiceList();
		expect(found.map((item) => [item.credit.id, item.credit.posted])).toEqual([[line.id, false]]);
		const entries = await db().journalEntry.count({
			where: { sourceType: 'BANK', sourceId: line.id }
		});
		await replaceBookedByLink(line.id, found[0]!.payment.id);
		const after = await db().bankTransaction.findUniqueOrThrow({
			where: { id: line.id },
			include: { payments: true }
		});
		expect(after.ignored).toBe(false);
		expect(after.payments).toHaveLength(1);
		expect(
			await db().journalEntry.count({ where: { sourceType: 'BANK', sourceId: line.id } })
		).toBe(entries);
		expect(await bookedTwiceList()).toEqual([]);
	});
});

describe('remittances that only add up together', () => {
	it('proposes the group, links it on request and undoes it from any of its remittances', async () => {
		const { sales, payments } = parseSalesExchange(
			[
				'Commande;Date;Client;Email;Libellé;Quantité;Prix unitaire;Compte;Type;Début;Fin;Factures',
				'S1;01/06/2027;Ines;;Stage;1;87;706;stage;;;H1',
				'S2;01/06/2027;Jules;;Stage;1;87;706;stage;;;H2'
			].join('\n'),
			[
				'Commande;Facture;Date;Mode;Détail;Montant;Référence',
				'S1;H1;01/06/2027;Carte bancaire;;87;',
				'S2;H2;01/06/2027;Carte bancaire;;87;'
			].join('\n')
		);
		await importSales(sales, payments, {
			system: 'Billetterie',
			fileNames: 'y',
			accounts: { '706': '706' }
		});
		const first = await credit('G1', '2027-06-02', 11000, 'REMISE CB 456 - NB0002/7');
		const second = await credit('G2', '2027-06-02', 6400, 'REMISE CB 789 - NB0001/8');
		await linkAutomatically(true);
		const { clusters } = await proposals();
		expect(clusters).toHaveLength(1);
		const [cluster] = clusters;
		expect(cluster!.late).toBe(false);
		expect(cluster!.lines.map((line) => line.id).sort()).toEqual([first.id, second.id]);
		expect(cluster!.payments.map((payment) => payment.amountCents)).toEqual([8700, 8700]);
		const paymentIds = cluster!.payments.map((payment) => payment.id);

		await expect(linkCluster([second.id, first.id], paymentIds, 'OTHER')).rejects.toThrow(
			/Précisez/
		);
		await expect(linkCluster([first.id], paymentIds, 'SPLIT')).rejects.toThrow(/plus proposé/);
		await linkCluster([second.id, first.id], paymentIds, 'SPLIT');
		const holder = await db().bankTransaction.findUniqueOrThrow({
			where: { id: first.id },
			include: { matches: true, payments: true, groupedMatches: true }
		});
		expect(holder.payments.map((payment) => payment.linkSource)).toEqual(['GROUP', 'GROUP']);
		expect(holder.groupedMatches.map((match) => match.transactionId)).toEqual([second.id]);
		const other = await db().bankTransaction.findUniqueOrThrow({
			where: { id: second.id },
			include: { matches: true }
		});
		expect(lineState(other)).toBe('rapprochee');
		expect((await proposals()).clusters).toEqual([]);
		const logged = await db().activityLog.findFirstOrThrow({ where: { action: 'BANK_GROUP' } });
		expect(logged.entityId).toBe(first.id);
		expect(logged.detail).toContain('87,00 € réparti en 23,00 € et 64,00 €');

		await bank.undo(second.id);
		expect(
			await db().activityLog.count({ where: { action: 'BANK_UNGROUP', entityId: first.id } })
		).toBe(1);
		const freed = await db().salesPayment.count({
			where: { id: { in: paymentIds }, transactionId: null }
		});
		expect(freed).toBe(2);
		expect(
			await db().bankMatch.count({ where: { transactionId: { in: [first.id, second.id] } } })
		).toBe(0);
		expect((await proposals()).clusters).toHaveLength(1);
	});
});

describe('remittances a few euros off', () => {
	it('proposes the group, links it with the gap booked apart, and undoes both', async () => {
		const { sales, payments } = parseSalesExchange(
			[
				'Commande;Date;Client;Email;Libellé;Quantité;Prix unitaire;Compte;Type;Début;Fin;Factures',
				'N1;12/10/2027;Lou;;Stage;1;377;706;stage;;;K1',
				'N2;12/10/2027;Max;;Stage;1;362.5;706;stage;;;K2',
				'N3;12/10/2027;Noa;;Stage;1;185;706;stage;;;K3'
			].join('\n'),
			[
				'Commande;Facture;Date;Mode;Détail;Montant;Référence',
				'N1;K1;12/10/2027;Carte bancaire;;377;',
				'N2;K2;12/10/2027;Carte bancaire;;362.5;',
				'N3;K3;12/10/2027;Carte bancaire;;185;'
			].join('\n')
		);
		await importSales(sales, payments, {
			system: 'Billetterie',
			fileNames: 'z',
			accounts: { '706': '706' }
		});
		const line = await credit('N1', '2027-10-14', 92400, 'REMISE CB 321 - NB0003/9');
		await linkAutomatically(true);
		const near = (await proposals()).nearMisses.find((item) => item.line.id === line.id);
		expect(near!.late).toBe(false);
		expect(near!.options).toHaveLength(1);
		const [option] = near!.options;
		expect(option!.gapCents).toBe(-50);
		const paymentIds = option!.payments.map((payment) => payment.id);

		await expect(linkNearMiss(line.id, paymentIds, ' ')).rejects.toThrow(/d’où vient/);
		await expect(linkNearMiss(line.id, paymentIds.slice(1), 'x')).rejects.toThrow(/plus proposé/);
		await linkNearMiss(line.id, paymentIds, 'Vente saisie à 924,50 €');
		const linked = await db().salesPayment.findMany({ where: { id: { in: paymentIds } } });
		expect(linked.map((payment) => [payment.transactionId, payment.linkSource])).toEqual(
			paymentIds.map(() => [line.id, 'GAP'])
		);
		const entry = await db().journalEntry.findFirstOrThrow({
			where: { sourceType: 'BANK', sourceId: line.id },
			include: { lines: true }
		});
		expect(entry.label).toContain('Écart de règlement');
		expect(entry.lines.map((item) => item.accountCode).sort()).toEqual(['512', '658']);
		const logged = await db().activityLog.findFirstOrThrow({ where: { action: 'BANK_GAP' } });
		expect(logged.detail).toContain(
			'il manque 0,50 € en banque, passés en 658 ; Vente saisie à 924,50 €'
		);
		expect((await proposals()).nearMisses.some((item) => item.line.id === line.id)).toBe(false);

		await bank.undo(line.id);
		expect(
			await db().journalEntry.count({ where: { sourceType: 'BANK', sourceId: line.id } })
		).toBe(2);
		expect(
			await db().salesPayment.count({ where: { id: { in: paymentIds }, transactionId: null } })
		).toBe(3);
	});
});

describe('a gap on imported history', () => {
	it('links the payments and books nothing, the history having its own books', async () => {
		const { sales, payments } = parseSalesExchange(
			[
				'Commande;Date;Client;Email;Libellé;Quantité;Prix unitaire;Compte;Type;Début;Fin;Factures',
				'H1;03/12/2027;Ana;;Stage;1;333.3;706;stage;;;H1'
			].join('\n'),
			[
				'Commande;Facture;Date;Mode;Détail;Montant;Référence',
				'H1;H1;03/12/2027;Carte bancaire;;333.3;'
			].join('\n')
		);
		await importSales(sales, payments, {
			system: 'Billetterie',
			fileNames: 'h',
			accounts: { '706': '706' }
		});
		const line = await db().bankTransaction.create({
			data: {
				accountId,
				fitid: 'H1',
				date: '2027-12-04',
				amountCents: 33300,
				label: 'REMISE CB 852 - NB0001/5',
				archived: true
			}
		});
		const near = (await proposals()).nearMisses.find((item) => item.line.id === line.id);
		const paymentIds = near!.options[0]!.payments.map((payment) => payment.id);
		await linkNearMiss(line.id, paymentIds, 'Vente saisie à 333,30 €');
		expect(
			await db().journalEntry.count({ where: { sourceType: 'BANK', sourceId: line.id } })
		).toBe(0);
		const logged = await db().activityLog.findFirstOrThrow({
			where: { action: 'BANK_GAP', entityId: line.id }
		});
		expect(logged.detail).toContain('historique importé : rien comptabilisé');
	});
});

describe('a gap the size of a commission', () => {
	it('refuses it when the bank debited no commission apart, and accepts it once the commission is there', async () => {
		const { sales, payments } = parseSalesExchange(
			[
				'Commande;Date;Client;Email;Libellé;Quantité;Prix unitaire;Compte;Type;Début;Fin;Factures',
				'P1;10/11/2027;Rose;;Stage;1;100.5;706;stage;;;M1'
			].join('\n'),
			[
				'Commande;Facture;Date;Mode;Détail;Montant;Référence',
				'P1;M1;10/11/2027;Carte bancaire;;100.5;'
			].join('\n')
		);
		await importSales(sales, payments, {
			system: 'Billetterie',
			fileNames: 'w',
			accounts: { '706': '706' }
		});
		await credit('P0', '2027-11-02', -30, 'COM CB 654 - NB0001/3');
		const line = await credit('P1', '2027-11-11', 10000, 'REMISE CB 654 - NB0001/4');
		await linkAutomatically(true);
		const near = (await proposals()).nearMisses.find((item) => item.line.id === line.id)!;
		expect(near.commissionApart).toBe(false);
		const paymentIds = near.options[0]!.payments.map((payment) => payment.id);
		await expect(linkNearMiss(line.id, paymentIds, 'Écart')).rejects.toThrow(/commission/);

		await credit('P2', '2027-11-11', -40, 'COM CB 654 - NB0001/4');
		expect(
			(await proposals()).nearMisses.find((item) => item.line.id === line.id)!.commissionApart
		).toBe(true);
		await linkNearMiss(line.id, paymentIds, 'Vente saisie à 100,50 €');
	});
});

describe('proposals read together', () => {
	it('names the remittance that is offered the same payment, and frees it once one is chosen', async () => {
		const { sales, payments } = parseSalesExchange(
			[
				'Commande;Date;Client;Email;Libellé;Quantité;Prix unitaire;Compte;Type;Début;Fin;Factures',
				'J1;10/01/2028;Zoé;;Stage;1;71.3;706;stage;;;J1'
			].join('\n'),
			[
				'Commande;Facture;Date;Mode;Détail;Montant;Référence',
				'J1;J1;10/01/2028;Carte bancaire;;71.3;'
			].join('\n')
		);
		await importSales(sales, payments, {
			system: 'Billetterie',
			fileNames: 'j',
			accounts: { '706': '706' }
		});
		const first = await credit('J1', '2028-02-10', 7130, 'REMISE CB 741 - NB0001/1');
		const second = await credit('J2', '2028-02-21', 7130, 'REMISE CB 741 - NB0001/2');
		const offered = (await proposals()).ambiguous.filter((item) =>
			[first.id, second.id].includes(item.line.id)
		);
		expect(
			offered.map((item) => [item.line.id, item.joint?.rivals.map((line) => line.id)])
		).toEqual([
			[first.id, [second.id]],
			[second.id, [first.id]]
		]);
		expect(offered[0]!.joint!.rivals[0]!.amountCents).toBe(7130);

		await linkChosen(
			first.id,
			offered[0]!.options[0]!.map((payment) => payment.id)
		);
		const after = await proposals();
		expect(after.ambiguous.some((item) => item.line.id === second.id)).toBe(false);
		expect(after.unmatched.some((line) => line.id === second.id)).toBe(true);
	});
});

describe('holiday vouchers booked on the bank before the waiting account', () => {
	it('moves the ticked ones the ANCV has not refunded to 5118 at their own date, once', async () => {
		const voucher = await db().salesPayment.findFirstOrThrow({
			where: { method: 'HOLIDAY_VOUCHER', transactionId: null }
		});
		await db().salesPayment.update({ where: { id: voucher.id }, data: { inHand: false } });
		const waiting = await balance('5118');
		const bankBefore = await balance('512');
		expect((await vouchersToHold()).map((row) => row.id)).toEqual([voucher.id]);
		await expect(holdVouchers([])).rejects.toThrow('Cochez au moins');
		expect(await holdVouchers([voucher.id])).toEqual({ count: 1, totalCents: voucher.amountCents });
		expect((await balance('5118')) - waiting).toBe(voucher.amountCents);
		expect(bankBefore - (await balance('512'))).toBe(voucher.amountCents);
		const entry = await db().journalEntry.findFirstOrThrow({
			where: { label: { startsWith: 'Chèques-vacances en attente' } },
			orderBy: { id: 'desc' }
		});
		expect(entry.date).toBe(voucher.date);
		expect(await vouchersToHold()).toEqual([]);
		await expect(holdVouchers([voucher.id])).rejects.toThrow('n’est plus compté en banque');
	});
});
