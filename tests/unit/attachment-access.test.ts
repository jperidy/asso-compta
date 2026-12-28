import { describe, expect, it } from 'vitest';
import { attachmentPath, canReadAttachment } from '#lib/domain/attachment-access';

const none = {
	purchaseId: null,
	salesDocumentId: null,
	equipmentId: null,
	agreementId: null,
	receiptId: null,
	actionId: null,
	draftId: null,
	productId: null,
	journalEntryId: null
};

describe('who may read an attached file', () => {
	it('places each file in the application of the record it belongs to', () => {
		expect(attachmentPath({ ...none, purchaseId: 1 })).toBe('/depenses');
		expect(attachmentPath({ ...none, draftId: 1 })).toBe('/depenses');
		expect(attachmentPath({ ...none, salesDocumentId: 1 })).toBe('/ventes');
		expect(attachmentPath({ ...none, equipmentId: 1 })).toBe('/inventaire');
		expect(attachmentPath({ ...none, agreementId: 1 })).toBe('/conventions');
		expect(attachmentPath({ ...none, receiptId: 1 })).toBe('/operations/recus');
		expect(attachmentPath({ ...none, productId: 1 })).toBe('/comptoir');
		expect(attachmentPath({ ...none, journalEntryId: 1 })).toBe('/exports');
		expect(attachmentPath({ ...none, actionId: 1 })).toBe('/actions');
		expect(attachmentPath(none)).toBeNull();
	});

	it('lets in whoever can open that application, and nobody else', () => {
		const purchase = { ...none, purchaseId: 1 };
		expect(canReadAttachment('depenses:read', purchase)).toBe(true);
		expect(canReadAttachment('depenses:limited', purchase)).toBe(true);
		expect(canReadAttachment('caisse:write,ventes:write', purchase)).toBe(false);
		expect(canReadAttachment('', purchase)).toBe(false);
	});

	it('keeps a file that belongs to nothing for the administrators', () => {
		expect(canReadAttachment('depenses:write', none)).toBe(false);
		expect(canReadAttachment('administration:write', none)).toBe(true);
	});
});
