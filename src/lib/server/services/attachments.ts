import { createHash } from 'node:crypto';
import { extname } from 'node:path';
import { db, type Tx } from '../db';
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

const officeXml = 'application/vnd.openxmlformats-officedocument';
const openDocument = 'application/vnd.oasis.opendocument';

/** Documents someone fills in: what the archive must hold for its extension */
const editable: Record<string, { mimeType: string; holds: string }> = {
	'.docx': { mimeType: `${officeXml}.wordprocessingml.document`, holds: 'word/' },
	'.xlsx': { mimeType: `${officeXml}.spreadsheetml.sheet`, holds: 'xl/' },
	'.pptx': { mimeType: `${officeXml}.presentationml.presentation`, holds: 'ppt/' },
	'.odt': { mimeType: `${openDocument}.text`, holds: `${openDocument}.text` },
	'.ods': { mimeType: `${openDocument}.spreadsheet`, holds: `${openDocument}.spreadsheet` },
	'.odp': { mimeType: `${openDocument}.presentation`, holds: `${openDocument}.presentation` }
};

/** Names of the archive entries that hold macros: Office, then LibreOffice */
const macros = ['vbaProject.bin', 'Basic/', 'Scripts/'];

/** Never one with macros, whatever its extension says */
export function detectEditable(name: string, content: Buffer) {
	const type = editable[extname(name).toLowerCase()];
	if (!type || content.subarray(0, 4).toString('latin1') !== 'PK\x03\x04') return undefined;
	if (!content.includes(type.holds) || macros.some((entry) => content.includes(entry))) {
		return undefined;
	}
	return type.mimeType;
}

/** What a browser shows by itself; the rest is downloaded */
export const isShown = (mimeType: string) =>
	mimeType === 'application/pdf' || mimeType.startsWith('image/');

async function read(file: File, isPhoto: boolean, withEditable = false) {
	if (file.size > maximumFileSize) throw new BusinessError('Le fichier dépasse 10 Mo.');
	const content = Buffer.from(await file.arrayBuffer());
	const mimeType =
		detectType(content) ?? (withEditable ? detectEditable(file.name, content) : undefined);
	if (!mimeType) {
		throw new BusinessError(
			withEditable
				? `« ${file.name} » : formats acceptés PDF, image, Word, Excel, PowerPoint (docx, xlsx, pptx) ou LibreOffice (odt, ods, odp), sans macro.`
				: 'Formats acceptés : PDF, JPEG, PNG ou WebP.'
		);
	}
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
		| { journalEntryId: number }
		| { actionId: number },
	file: File,
	{ isPhoto = false } = {}
) {
	const { content, mimeType } = await read(file, isPhoto, 'actionId' in target);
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

/** The same files on another action: nothing is stored twice, and a file never leaves the storage */
export async function copyDocuments(tx: Tx, fromId: number, actionId: number, id?: number) {
	const files = await tx.attachment.findMany({
		where: { actionId: fromId, ...(id && { id }) },
		select: { fileName: true, mimeType: true, size: true, sha256: true, storageKey: true },
		orderBy: { id: 'asc' }
	});
	await tx.attachment.createMany({ data: files.map((file) => ({ ...file, actionId })) });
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
