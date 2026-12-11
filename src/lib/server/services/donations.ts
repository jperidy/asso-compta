import { db } from '../db';
import { BusinessError } from '../errors';

const giftAccounts = ['7541', '7542'];

/** Gifts booked as operations and still standing, each with the receipt issued for it, if any */
export async function listGifts() {
	const [entries, receipts] = await Promise.all([
		db().journalEntry.findMany({
			where: {
				sourceType: 'OPERATION',
				reversesId: null,
				reversedBy: null,
				lines: { some: { accountCode: { in: giftAccounts } } }
			},
			include: { lines: true },
			orderBy: [{ date: 'desc' }, { id: 'desc' }]
		}),
		db().donationReceipt.findMany({
			include: { attachments: { select: { id: true, fileName: true } } }
		})
	]);
	const byOperation = new Map(receipts.map((receipt) => [receipt.operationId, receipt]));
	return entries.map((entry) => ({
		operationId: entry.sourceId,
		date: entry.date,
		label: entry.label,
		amountCents: entry.lines
			.filter((line) => giftAccounts.includes(line.accountCode))
			.reduce((sum, line) => sum + line.creditCents - line.debitCents, 0),
		receipt: byOperation.get(entry.sourceId) ?? null
	}));
}

export const countGiftsWithoutReceipt = async () =>
	(await listGifts()).filter((gift) => !gift.receipt).length;

export async function giftOr404(operationId: number) {
	return (await listGifts()).find((gift) => gift.operationId === operationId) ?? null;
}

export async function saveReceipt(
	operationId: number,
	input: { number: string; issuedOn: string }
) {
	const number = input.number.trim();
	if (!number) throw new BusinessError('Indiquez le numéro du reçu.');
	if (!(await giftOr404(operationId))) throw new BusinessError('Ce don n’existe plus.');
	const twin = await db().donationReceipt.findFirst({
		where: { number, NOT: { operationId } }
	});
	if (twin) throw new BusinessError('Ce numéro de reçu est déjà utilisé.');
	return db().donationReceipt.upsert({
		where: { operationId },
		create: { operationId, number, issuedOn: input.issuedOn },
		update: { number, issuedOn: input.issuedOn }
	});
}
