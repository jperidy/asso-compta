import { zipSync, strToU8 } from 'fflate';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { repetitions } from '#lib/domain/repetition';
import { serializeAccess } from '#lib/domain/permissions';
import { createBackup, readBackup, restoreBackup } from '#lib/server/backup';
import { db } from '#lib/server/db';
import { addDocuments, documentsOf, removeDocument } from '#lib/server/services/action-documents';
import { createAction, finishAction } from '#lib/server/services/actions';
import { detectEditable } from '#lib/server/services/attachments';
import { createEvent } from '#lib/server/services/team-events';
import { listMembers, type Reader } from '#lib/server/services/team';
import { loadBoard } from '#lib/server/services/team-board';
import { freshDatabase } from './setup';

const today = '2027-04-06';
let context: Awaited<ReturnType<typeof freshDatabase>>;
let director: Reader;
let lea: Reader;
let directorId: number;

const office = (paths: string[]) =>
	Buffer.from(zipSync(Object.fromEntries(paths.map((path) => [path, strToU8('x')]))));
const word = office(['[Content_Types].xml', 'word/document.xml']);
const file = (name: string, content = word) => new File([new Uint8Array(content)], name);

const user = async (name: string, level: string): Promise<Reader> => {
	const access = serializeAccess({ actions: level });
	const row = await db().user.create({ data: { email: `${name}@example.org`, name, access } });
	return { id: row.id, name, access };
};
const make = (title: string, changes = {}, parentId: number | null = null) =>
	createAction(
		director,
		{
			title,
			description: '',
			nature: 'ORGANISATION',
			personId: directorId,
			dueDate: '2027-04-20',
			estimatedMinutes: 60,
			watcherIds: [],
			eventId: null,
			role: 'useful',
			repetition: repetitions.non,
			afterIds: [],
			...changes
		},
		parentId,
		today
	);
const seen = async (id: number) => {
	const board = await loadBoard(director, today);
	const { own, others } = await documentsOf(board, board.actions.get(id)!);
	return {
		own: own.map((one) => one.fileName),
		others: others.map((one) => [one.title, ...one.documents.map((doc) => doc.fileName)])
	};
};
const done = { doneDate: today, spentMinutes: null, comment: '' };

beforeAll(async () => {
	context = await freshDatabase();
	director = await user('Robin', 'write');
	lea = await user('Lea', 'limited');
	directorId = (await listMembers()).find((member) => member.name === 'Robin')!.id;
});
afterAll(() => context.dispose());

it('recognises the documents to fill in, and refuses macros and disguises', () => {
	expect(detectEditable('Trame.DOCX', word)).toContain('wordprocessingml');
	expect(detectEditable('trame.xlsx', word)).toBeUndefined();
	expect(detectEditable('trame.docm', word)).toBeUndefined();
	expect(
		detectEditable('trame.docx', office(['word/document.xml', 'word/vbaProject.bin']))
	).toBeUndefined();
	const sheet = 'application/vnd.oasis.opendocument.spreadsheet';
	expect(detectEditable('trame.ods', office([sheet]))).toBe(sheet);
	expect(detectEditable('trame.ods', office([sheet, 'Basic/script-lc.xml']))).toBeUndefined();
	expect(detectEditable('trame.docx', Buffer.from('<html>word/</html>'))).toBeUndefined();
});

it('gives the documents of an action to those that start from it', async () => {
	const template = await make('Créer la trame');
	await addDocuments(director, template.id, [file('trame.docx')]);
	const offer = await make('Rédiger une offre', { afterIds: [template.id] });
	const step = await make('Relire', {}, template.id);
	expect(await seen(template.id)).toEqual({ own: ['trame.docx'], others: [] });
	expect((await seen(offer.id)).others).toEqual([['Créer la trame', 'trame.docx']]);
	expect((await seen(step.id)).others).toEqual([['Créer la trame', 'trame.docx']]);

	await expect(addDocuments(lea, template.id, [file('autre.docx')])).rejects.toThrow('suivie');
	await expect(addDocuments(director, template.id, [])).rejects.toThrow('Choisissez');
	await expect(
		addDocuments(director, template.id, [file('page.html', Buffer.from('<html>'))])
	).rejects.toThrow('formats acceptés');

	const { id } = await db().attachment.findFirstOrThrow({ where: { actionId: template.id } });
	await expect(removeDocument(lea, template.id, id)).rejects.toThrow('suivie');
	// Through another action, nothing goes
	await removeDocument(director, offer.id, id);
	expect((await seen(template.id)).own).toEqual(['trame.docx']);
	await removeDocument(director, template.id, id);
	expect((await seen(template.id)).own).toEqual([]);
});

it('keeps them for the next turn, the next edition and through a backup', async () => {
	const monthly = await make('Bilan du mois', { repetition: repetitions.mois });
	await addDocuments(director, monthly.id, [file('bilan.docx')]);
	await finishAction(director, monthly.id, done, today);
	const next = await db().teamAction.findFirstOrThrow({
		where: { title: 'Bilan du mois', id: { not: monthly.id } }
	});
	expect((await seen(next.id)).own).toEqual(['bilan.docx']);
	const { id } = await db().attachment.findFirstOrThrow({ where: { actionId: monthly.id } });
	await removeDocument(director, monthly.id, id);
	expect((await seen(next.id)).own).toEqual(['bilan.docx']);
	// Added once it is over: the turn already waiting receives it too
	await addDocuments(director, monthly.id, [file('exemple.docx')]);
	expect((await seen(next.id)).own).toEqual(['bilan.docx', 'exemple.docx']);

	const project = { name: 'Fête', startDate: '2027-05-22', endDate: '', responsibleId: directorId };
	const first = await createEvent(director, project, null, false, today);
	const poster = await make('Affiche', { eventId: first.id });
	await addDocuments(director, poster.id, [file('affiche.docx')]);
	await createEvent(
		director,
		{ ...project, startDate: '2028-05-20' },
		{ eventId: first.id },
		false,
		today
	);
	const copy = await db().teamAction.findFirstOrThrow({
		where: { title: 'Affiche', id: { not: poster.id } }
	});
	expect((await seen(copy.id)).own).toEqual(['affiche.docx']);

	const name = await createBackup();
	await db().attachment.deleteMany();
	await restoreBackup(await readBackup(name), { keepAccounts: true });
	expect((await seen(copy.id)).own).toEqual(['affiche.docx']);
});
