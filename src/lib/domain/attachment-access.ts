import { canSee, isAdmin } from './permissions';

/** The records a file may be attached to, as the columns of an attachment hold them */
export interface AttachmentTarget {
	purchaseId: number | null;
	draftId: number | null;
	salesDocumentId: number | null;
	equipmentId: number | null;
	agreementId: number | null;
	receiptId: number | null;
	productId: number | null;
	journalEntryId: number | null;
	actionId: number | null;
}

/** The page of the application where the record of a file is shown; null when the file belongs to nothing */
export function attachmentPath(file: AttachmentTarget) {
	if (file.purchaseId !== null || file.draftId !== null) return '/depenses';
	if (file.salesDocumentId !== null) return '/ventes';
	if (file.equipmentId !== null) return '/inventaire';
	if (file.agreementId !== null) return '/conventions';
	if (file.receiptId !== null) return '/operations/recus';
	if (file.productId !== null) return '/comptoir';
	if (file.journalEntryId !== null) return '/exports';
	if (file.actionId !== null) return '/actions';
	return null;
}

/** A file is read by whoever may open the application of its record; one without a record, by the administrators only */
export function canReadAttachment(access: string, file: AttachmentTarget) {
	const path = attachmentPath(file);
	return path === null ? isAdmin({ access }) : canSee(access, path);
}
