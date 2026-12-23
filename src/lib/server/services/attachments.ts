import { createHash } from 'node:crypto';
import { db } from '../db';
import { BusinessError } from '../errors';
import { storage } from '../storage';

export const maximumFileSize = 10 * 1024 * 1024;

const signatures: [mimeType: string, offset: number, bytes: string][] = [
	['application/pdf', 0, '%PDF'],
	['image/png', 1, 'PNG'],
	['image/jpeg', 0, 'ÿØÿ'],
	['image/webp', 8, 'WEBP']
];

export function detectType(content: Buffer) {
	return signatures.find(
		([, offset, bytes]) =>
			content.subarray(offset, offset + bytes.length).toString('latin1') === bytes
	)?.[0];
}

async function read(file: File, isPhoto: boolean) {
	if (file.size > maximumFileSize) throw new BusinessError('Le fichier dépasse 10 Mo.');
	const content = Buffer.from(await file.arrayBuffer());
	const mimeType = detectType(content);
	if (!mimeType) throw new BusinessError('Formats acceptés : PDF, JPEG, PNG ou WebP.');
	if (isPhoto && !mimeType.startsWith('image/')) {
		throw new BusinessError('La photo doit être au format JPEG, PNG ou WebP.');
	}
	return { content, mimeType };
}

export const checkPhoto = async (file: File) => void (await read(file, true));

export async function attach(
	target:
		| { purchaseId: number }
		| { salesDocumentId: number }
		| { equipmentId: number }
		| { agreementId: number }
		| { draftId: number }
		| { receiptId: number }
		| { productId: number }
		| { journalEntryId: number },
	file: File,
	{ isPhoto = false } = {}
) {
	const { content, mimeType } = await read(file, isPhoto);
	const fileName = file.name.replace(/[^\p{L}\p{N}._ -]/gu, '_').slice(-120);
	const storageKey = await storage().put(fileName, content, mimeType);
	return db().attachment.create({
		data: {
			...target,
			isPhoto,
			fileName,
			mimeType,
			size: content.length,
			sha256: createHash('sha256').update(content).digest('hex'),
			storageKey
		}
	});
}

export const findAttachment = (id: number) => db().attachment.findUnique({ where: { id } });

/** The stored file, null when the storage no longer holds it */
export async function openAttachmentFile(attachment: { storageKey: string }) {
	try {
		return await storage().open(attachment.storageKey);
	} catch (error) {
		if (await storage().find(attachment.storageKey)) throw error;
		return null;
	}
}

export async function readAttachment(id: number) {
	const attachment = await db().attachment.findUnique({ where: { id } });
	if (!attachment) return null;
	try {
		return { ...attachment, content: await storage().get(attachment.storageKey) };
	} catch (error) {
		if (await storage().find(attachment.storageKey)) throw error;
		return { ...attachment, content: null };
	}
}
