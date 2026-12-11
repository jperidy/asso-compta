import {
	receiptModes,
	receiptNatures,
	receiptNumber,
	sirenOf,
	type ReceiptMode,
	type ReceiptNature
} from '#lib/domain/donations';
import { isIsoDate } from '#lib/domain/dates';
import { db } from '../db';
import { BusinessError } from '../errors';
import { nextSequence } from './ledger';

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
		individual: entry.lines.some((line) => line.accountCode === '7541'),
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

export interface GeneratedReceiptInput {
	donorName: string;
	donorAddress: string;
	donorZipCode: string;
	donorCity: string;
	nature: ReceiptNature;
	paymentMode: ReceiptMode;
	issuedOn: string;
}

async function issuer() {
	const organization = await db().organization.findUniqueOrThrow({ where: { id: 1 } });
	const registry =
		sirenOf(organization.siret).length === 9
			? sirenOf(organization.siret)
			: organization.rna.trim();
	const missing = [
		!organization.purpose.trim() && 'l’objet de l’association',
		!registry && 'le SIRET ou le numéro RNA',
		!organization.address.trim() && 'l’adresse'
	].filter(Boolean);
	if (missing.length) {
		throw new BusinessError(
			`Complétez d’abord dans Réglages > Association : ${missing.join(', ')}.`
		);
	}
	return { organization, registry };
}

/** The receipt of a gift made by an individual, numbered by the application when it is first generated */
export async function generateReceipt(operationId: number, input: GeneratedReceiptInput) {
	const gift = await giftOr404(operationId);
	if (!gift) throw new BusinessError('Ce don n’existe plus.');
	if (!gift.individual) {
		throw new BusinessError(
			'Ce reçu concerne les dons des particuliers. Le mécénat d’entreprise a son propre modèle de reçu.'
		);
	}
	if (!input.donorName.trim()) throw new BusinessError('Indiquez le nom du donateur.');
	if (!isIsoDate(input.issuedOn)) throw new BusinessError('Date d’émission invalide.');
	await issuer();
	const data = {
		issuedOn: input.issuedOn,
		donorName: input.donorName.trim(),
		donorAddress: input.donorAddress.trim(),
		donorZipCode: input.donorZipCode.trim(),
		donorCity: input.donorCity.trim(),
		nature: input.nature,
		paymentMode: input.nature === 'CASH_GIFT' ? input.paymentMode : ''
	};
	return db().$transaction(async (tx) => {
		const existing = await tx.donationReceipt.findUnique({ where: { operationId } });
		if (existing?.donorName) {
			throw new BusinessError(`Le reçu ${existing.number} est déjà généré : il ne se modifie pas.`);
		}
		if (existing) return tx.donationReceipt.update({ where: { operationId }, data });
		const number = receiptNumber(
			input.issuedOn.slice(0, 4),
			await nextSequence(tx, `RECEIPT:${input.issuedOn.slice(0, 4)}`)
		);
		return tx.donationReceipt.create({ data: { ...data, operationId, number } });
	});
}

export async function receiptDocument(operationId: number) {
	const gift = await giftOr404(operationId);
	if (!gift?.receipt?.donorName) throw new BusinessError('Ce reçu n’a pas été généré ici.');
	const { organization, registry } = await issuer();
	return {
		gift,
		receipt: gift.receipt,
		organization,
		registry,
		natureLabel: receiptNatures[gift.receipt.nature as ReceiptNature],
		modeLabel: receiptModes[gift.receipt.paymentMode as ReceiptMode] ?? ''
	};
}
