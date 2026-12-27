import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import * as bank from '#lib/server/services/bank';
import * as cash from '#lib/server/services/cash';
import * as operations from '#lib/server/services/operations';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
beforeAll(async () => {
	context = await freshDatabase();
});
afterAll(() => context.dispose());

const imported = (fitid: string, date: string, amountCents: number, label = 'VERST DEPOT') =>
	bank.importStatements([
		{
			bankId: '1',
			branchId: '1',
			number: '1',
			savings: false,
			start: '2027-01-01',
			balanceCents: 0,
			balanceDate: '2027-12-31',
			lines: [{ fitid, date, amountCents, label, reference: '' }]
		}
	]);
const byHand = (date: string, amountCents: number) =>
	operations.recordCashDeposit({ date, label: 'Dépôt d’espèces', amountCents, method: 'CASH' });
const balance = async () => (await cash.cashBook()).balanceCents;
const line = (fitid: string) =>
	db().bankTransaction.findFirstOrThrow({ where: { fitid }, include: { matches: true } });

describe('a deposit written by hand and its line on the statement', () => {
	it('are linked by the import when the entry came first', async () => {
		const operationId = await byHand('2027-03-06', 80000);
		expect(await imported('A1', '2027-03-08', 80000)).toMatchObject({ created: 1, cashLinked: 1 });
		expect((await line('A1')).matches.map((m) => m.operationId)).toEqual([operationId]);
		expect(await balance()).toBe(-80000);
		expect(await cash.cashTransferSuggestions()).toEqual([]);
	});

	it('leaves alone a line of the same amount that is not cash', async () => {
		await byHand('2027-04-01', 5000);
		expect(await imported('B1', '2027-04-02', 5000, 'VIR CLUB VOISIN')).toMatchObject({
			cashLinked: 0
		});
	});

	it('are proposed, and never booked twice, when the statement came first', async () => {
		const before = await balance();
		await imported('C1', '2027-05-03', 70000);
		const { id } = await line('C1');
		const operationId = await byHand('2027-05-05', 70000);
		const [proposal] = await cash.cashTransferSuggestions();
		expect(proposal!.moves.map((m) => m.operationId)).toEqual([operationId]);

		expect(await bank.validateCashTransfers()).toBe(0);
		await expect(bank.validateCashTransfers([id])).rejects.toThrow('déjà saisi à la main');
		await expect(bank.classify(id, [{ accountCode: '53', amountCents: 70000 }])).rejects.toThrow(
			'déjà saisi à la main'
		);
		await expect(bank.linkCashMove(id, operationId + 1)).rejects.toThrow('plus à rapprocher');

		await bank.linkCashMove(id, operationId);
		expect(await balance()).toBe(before - 70000);
		expect(await cash.cashTransferSuggestions()).toEqual([]);
	});

	it('are proposed when the entry is dated after the bank, though imported later', async () => {
		const operationId = await byHand('2027-06-10', 30000);
		expect(await imported('D1', '2027-06-07', 30000)).toMatchObject({ cashLinked: 0 });
		const [proposal] = await cash.cashTransferSuggestions();
		expect(proposal!.moves.map((m) => m.operationId)).toEqual([operationId]);
		await bank.linkCashMove(proposal!.id, operationId);
	});

	it('are booked apart when the person says they are two movements', async () => {
		await imported('E1', '2027-07-05', 20000);
		await byHand('2027-07-06', 20000);
		const before = await balance();
		await bank.validateCashTransfers([(await line('E1')).id], true);
		expect(await balance()).toBe(before - 20000);
	});

	it('finds what is already in the books before a new entry', async () => {
		const known = await cash.sameCashMoves({ date: '2027-07-06', amountCents: 20000 });
		expect(known.map((m) => m.sourceType).sort()).toEqual(['BANK', 'OPERATION']);
		expect(await cash.sameCashMoves({ date: '2027-07-06', amountCents: -20000 })).toEqual([]);
	});

	it('takes the amount of the bank when the entry is less than a euro off', async () => {
		const before = await balance();
		await byHand('2027-09-01', 45050);
		const result = await imported('F1', '2027-09-20', 45000);
		expect(result).toMatchObject({ cashLinked: 1 });
		expect(result.cashNotes[0]).toMatch(/450,50.*450,00/);
		expect(await balance()).toBe(before - 45000);
		const { matches } = await line('F1');
		const entry = await db().journalEntry.findFirstOrThrow({
			where: {
				sourceType: 'OPERATION',
				sourceId: matches[0]!.operationId!,
				reversesId: null,
				reversedBy: null
			},
			include: { lines: true }
		});
		expect(entry.date).toBe('2027-09-01');
		expect(entry.lines.map((l) => l.debitCents + l.creditCents)).toEqual([45000, 45000]);
	});

	it('goes back to the amount typed when the link is undone', async () => {
		const { id, matches } = await line('F1');
		const before = await balance();
		await bank.undo(id);
		expect(await balance()).toBe(before - 50);
		const [proposal] = await cash.cashTransferSuggestions();
		expect(proposal!.moves[0]).toMatchObject({
			operationId: matches[0]!.operationId,
			label: 'Dépôt d’espèces',
			amountCents: 45050
		});
		// Chosen from the page of the operation, the bank still decides
		await bank.reconcile(id, [`operation:${matches[0]!.operationId}`], true);
		expect(await balance()).toBe(before);
	});

	const gapLines = (fitid: string) =>
		line(fitid).then(({ id }) =>
			db().journalLine.findMany({
				where: { entry: { sourceType: 'BANK', sourceId: id, reversesId: null, reversedBy: null } },
				orderBy: { accountCode: 'asc' }
			})
		);

	it('keeps the entry and books the gap apart when the month is locked', async () => {
		const before = await balance();
		await byHand('2027-10-02', 33050);
		await db().organization.update({ where: { id: 1 }, data: { lockedUntil: '2027-10-31' } });
		const result = await imported('G1', '2027-11-01', 33000);
		await db().organization.update({ where: { id: 1 }, data: { lockedUntil: '' } });
		expect(result).toMatchObject({ cashLinked: 1 });
		expect(result.cashNotes[0]).toContain('658');
		expect(await balance()).toBe(before - 33050);
		expect((await gapLines('G1')).map((l) => [l.accountCode, l.debitCents, l.creditCents])).toEqual(
			[
				['512', 0, 50],
				['658', 50, 0]
			]
		);
	});

	it('does not touch the cash that was counted since, for a withdrawal too', async () => {
		await operations.recordCashWithdrawal({
			date: '2027-11-05',
			label: 'Retrait',
			amountCents: 9050,
			method: 'CASH'
		});
		await db().cashCount.create({
			data: { date: '2027-11-06', expectedCents: 0, countedCents: 0 }
		});
		const before = await balance();
		await imported('W1', '2027-11-08', -9000, 'RETRAIT DAB');
		expect(await balance()).toBe(before);
		expect((await gapLines('W1')).map((l) => [l.accountCode, l.debitCents, l.creditCents])).toEqual(
			[
				['512', 50, 0],
				['758', 0, 50]
			]
		);
		await bank.undo((await line('W1')).id);
		expect(await gapLines('W1')).toEqual([]);
		await bank.linkCashMove(
			(await line('W1')).id,
			(await cash.unlinkedCashMoves()).find((m) => m.amountCents === -9050)!.operationId
		);
	});

	it('leaves the choice when a line that does not read like cash also fits', async () => {
		await imported('X1', '2027-11-12', 17000, 'VIR AGENCE');
		const operationId = await byHand('2027-11-11', 17000);
		const result = await imported('X2', '2027-11-20', 17000);
		expect(result.cashLinked).toBe(0);
		expect(result.cashNotes[0]).toContain('à rapprocher');
		// The line without a word of cash can still be linked, or booked apart
		const { id } = await line('X1');
		await expect(
			bank.classify(id, [{ accountCode: '53', amountCents: 17000 }])
		).rejects.toMatchObject({ field: 'separate' });
		await bank.linkCashMove(id, operationId);
		await bank.validateCashTransfers([(await line('X2')).id]);
	});

	it('compares the share in cash of a split line', async () => {
		await imported('S1', '2027-11-25', 50000, 'REMISE MIXTE');
		await byHand('2027-11-24', 20000);
		const { id } = await line('S1');
		const parts = [
			{ accountCode: '53', amountCents: 20000 },
			{ accountCode: '706', amountCents: 30000 }
		];
		await expect(bank.classify(id, parts)).rejects.toThrow('déjà saisi à la main');
		await bank.classify(id, parts, true);
		expect((await line('S1')).posted).toBe(true);
	});

	it('does not book in cash, from the history or a new rule, what was written by hand', async () => {
		await byHand('2027-08-02', 91000);
		await imported('R1', '2027-08-01', 91000, 'DIVERS CREDIT');
		const { id, accountId } = await line('R1');
		await bank.classify(id, [{ accountCode: '758', amountCents: 91000 }]);
		const rule = { pattern: 'DIVERS CREDIT', categoryId: null, accountCode: '53' };
		expect((await bank.previewRule(rule)).byHand.map((l) => l.id)).toEqual([id]);
		expect(await bank.applyRule(rule, undefined, [id])).toMatchObject({ rebooked: 0 });

		await db().bankTransaction.create({
			data: {
				accountId,
				fitid: 'HIST',
				date: '2027-08-03',
				amountCents: 91000,
				label: 'VERST',
				archived: true,
				cashTransfer: true
			}
		});
		expect(await bank.countBookableHistory()).toBe(0);
		expect(await bank.countDoubledHistory()).toBe(1);
	});

	it('shows what the bank never saw, and what was on its way on a given day', async () => {
		const operationId = await byHand('2027-06-29', 12300);
		const { unseen } = await cash.cashControls('2027-09-30');
		expect(unseen.find((m) => m.operationId === operationId)).toMatchObject({ late: true });
		await imported('T1', '2027-07-02', 12300);
		const inTransit = async (day: string) =>
			(await cash.cashInTransit(day)).some((m) => m.operationId === operationId);
		expect(await inTransit('2027-06-30')).toBe(true);
		expect(await inTransit('2027-07-02')).toBe(false);
	});

	it('does not count the balance carried into a new year a second time', async () => {
		const before = await balance();
		const year = await db().fiscalYear.findFirstOrThrow();
		await db().journalEntry.create({
			data: {
				fiscalYearId: year.id,
				number: 99999,
				journal: 'OD',
				date: '2027-12-31',
				label: 'Report à nouveau',
				pieceRef: 'AN',
				pieceDate: '2027-12-31',
				sourceType: 'CARRYFORWARD',
				sourceId: year.id,
				lines: { create: [{ accountCode: '53', debitCents: 50000 }] }
			}
		});
		expect(await balance()).toBe(before);
	});

	it('does not let a rule book again what was written by hand', async () => {
		await byHand('2027-12-20', 61000);
		await imported('H1', '2027-12-01', 61050);
		await bank.saveRule({ pattern: 'VERST DEPOT', categoryId: null, accountCode: '53' });
		expect(await bank.applyRules()).toBe(0);
	});
});
