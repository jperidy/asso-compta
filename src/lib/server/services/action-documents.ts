import { isOpen } from '#lib/domain/actions';
import { db } from '../db';
import { BusinessError } from '../errors';
import { editable, note } from './actions';
import { attach, copyDocuments } from './attachments';
import type { Reader } from './team';
import { loadBoard, type Board, type BoardAction } from './team-board';

const shown = { id: true, fileName: true, mimeType: true, actionId: true } as const;

/** What someone can start from: the documents of the action, then those of its main action and of the ones it waits for */
export async function documentsOf(board: Board, action: BoardAction) {
	const sources = [...(action.parentId ? [action.parentId] : []), ...action.afterIds];
	const files = await db().attachment.findMany({
		where: { actionId: { in: [action.id, ...sources] } },
		select: shown,
		orderBy: { id: 'asc' }
	});
	const from = (id: number) => files.filter((file) => file.actionId === id);
	return {
		own: from(action.id),
		others: sources.flatMap((id) => {
			const source = board.actions.get(id);
			const documents = from(id);
			return source && documents.length ? [{ id, title: source.title, documents }] : [];
		})
	};
}

/** The turn already created by repetition, and in it the same step for a step */
function nextTurn({ actions }: Board, action: BoardAction): BoardAction | undefined {
	const parent = action.parentId ? actions.get(action.parentId) : undefined;
	const following = parent && nextTurn({ actions } as Board, parent);
	if (!following && (parent || !action.repeated)) return undefined;
	return [...actions.values()]
		.filter(
			(one) =>
				one.id > action.id &&
				one.title === action.title &&
				one.parentId === (following?.id ?? null) &&
				isOpen(one)
		)
		.sort((a, b) => a.id - b.id)[0];
}

/** Also once the action is over: the document it produced is where the next ones start */
export async function addDocuments(user: Reader, id: number, files: File[]) {
	const board = await loadBoard(user);
	editable(board, id);
	if (!files.length) throw new BusinessError('Choisissez un fichier.');
	const next = nextTurn(board, board.actions.get(id)!);
	for (const file of files) {
		const added = await attach({ actionId: id }, file);
		await db().$transaction(async (tx) => {
			await note(tx, id, `Document ajouté : ${added.fileName}`);
			if (!next) return;
			await copyDocuments(tx, id, next.id, added.id);
			await note(tx, next.id, `Document ajouté : ${added.fileName}`);
		});
	}
}

/** The file stays in storage: another turn of the action may rest on it */
export async function removeDocument(user: Reader, id: number, fileId: number) {
	editable(await loadBoard(user), id);
	await db().$transaction(async (tx) => {
		const file = await tx.attachment.findFirst({ where: { id: fileId, actionId: id } });
		if (!file) return;
		await tx.attachment.delete({ where: { id: fileId } });
		await note(tx, id, `Document retiré : ${file.fileName}`);
	});
}
