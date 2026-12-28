import { db } from '../db';
import { BusinessError } from '../errors';
import { editable, note } from './actions';
import { attach } from './attachments';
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

/** Also once the action is over: the document it produced is where the next ones start */
export async function addDocuments(user: Reader, id: number, files: File[]) {
	editable(await loadBoard(user), id);
	if (!files.length) throw new BusinessError('Choisissez un fichier.');
	for (const file of files) {
		const { fileName } = await attach({ actionId: id }, file);
		await db().$transaction((tx) => note(tx, id, `Document ajouté : ${fileName}`));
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
