import { db, type Tx } from '../db';
import type { DraftStatus, Prisma } from '../generated/prisma/client';
import { BusinessError } from '../errors';

export interface DraftInput {
	label: string;
	supplier: string;
	amountCents: number;
}

export async function createDraft(input: DraftInput) {
	if (!input.label.trim() && !input.supplier.trim()) {
		throw new BusinessError(
			'Indiquez au moins l’objet ou le fournisseur pour retrouver le brouillon.'
		);
	}
	return db().expenseDraft.create({
		data: { ...input, label: input.label.trim() || input.supplier.trim() }
	});
}

export const listDrafts = () =>
	db().expenseDraft.findMany({
		include: { attachments: { select: { id: true, fileName: true } } },
		orderBy: { id: 'desc' }
	});

export const countDrafts = () => db().expenseDraft.count();

export const getDraft = (id: number) =>
	db().expenseDraft.findUnique({
		where: { id },
		include: { attachments: { select: { id: true, fileName: true } } }
	});

const transition = async (
	id: number,
	from: DraftStatus[],
	data: Prisma.ExpenseDraftUpdateInput
) => {
	const draft = await db().expenseDraft.findUnique({ where: { id } });
	if (!draft || !from.includes(draft.status)) {
		throw new BusinessError('Ce brouillon ne peut pas passer à cette étape.');
	}
	return db().expenseDraft.update({ where: { id }, data });
};

export const submitDraft = (id: number) =>
	transition(id, ['DRAFT', 'REFUSED'], { status: 'SUBMITTED', refusalReason: '' });

export async function refuseDraft(id: number, reason: string) {
	if (!reason.trim()) throw new BusinessError('Indiquez le motif du refus.');
	return transition(id, ['SUBMITTED'], { status: 'REFUSED', refusalReason: reason.trim() });
}

export const countSubmittedDrafts = () =>
	db().expenseDraft.count({ where: { status: 'SUBMITTED' } });

export const deleteDraft = (id: number) => db().expenseDraft.delete({ where: { id } });

/** The draft became an expense: its files follow and the draft goes */
export async function completeDraft(tx: Tx, draftId: number, purchaseId: number) {
	await tx.attachment.updateMany({ where: { draftId }, data: { purchaseId, draftId: null } });
	await tx.expenseDraft.deleteMany({ where: { id: draftId } });
}
