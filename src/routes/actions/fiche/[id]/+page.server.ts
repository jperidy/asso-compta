import { isOpen, minutesLeft, plural } from '#lib/domain/actions';
import { wholeGroups } from '#lib/domain/inventory';
import { isMovable } from '#lib/domain/planning';
import { isEnabled } from '#lib/domain/modules';
import { disabledModules } from '#lib/server/organization';
import { mayPlan } from '#lib/server/services/planning';
import { canSee } from '#lib/domain/permissions';
import { redirectWith } from '#lib/server/flash';
import { action, keepOrigin } from '#lib/server/forms';
import {
	addNote,
	confirmProposal,
	notesOf,
	reopenAction,
	startAction,
	takeAction,
	waiveAction
} from '#lib/server/services/actions';
import { documentsOf } from '#lib/server/services/action-documents';
import type { Reader } from '#lib/server/services/team';
import { groupChoices } from '#lib/server/services/allocations';
import {
	canEdit,
	childrenOf,
	personView,
	viewAction,
	waitingFor
} from '#lib/server/services/team-board';
import { actionPage, reader } from '#lib/server/team-pages';

export const load = async ({ locals, params }) => {
	const { board, action } = await actionPage(locals.user, params.id);
	const notes = await notesOf(action.id);
	const inventory =
		canSee(locals.user!.access, '/inventaire') && isEnabled('/inventaire', await disabledModules());
	const covered = action.equipmentIds.length > 1 && inventory;
	const { whole, rest } = wholeGroups(action.equipmentIds, covered ? await groupChoices() : []);
	const equipmentDone = action.equipmentIds.length - action.equipmentLeft.length;
	const documents = await documentsOf(board, action);
	return {
		documents: documents.own,
		/** Of the actions it waits for, and of its main one */
		otherDocuments: documents.others,
		today: board.today,
		/** « Parc : Dériveurs », when it covers all of it */
		wholeGroups: whole.length
			? [...whole, ...(rest.length ? [plural(rest.length, 'autre')] : [])]
			: [],
		/** Noted one by one in the inventory, before the action is over */
		equipmentDone: isOpen(action) ? equipmentDone : 0,
		waiting: waitingFor(board, action.id).map((one) => ({
			id: one.id,
			title: one.title,
			dueDate: one.dueDate,
			responsible: board.members.get(one.responsibleId ?? 0)?.name ?? ''
		})),
		contributes: board.viewer.contributes,
		/** Someone may put its work in their days, or the direction in anyone's */
		mayPlace:
			isOpen(action) &&
			minutesLeft(action) > 0 &&
			(action.responsibleId ? mayPlan(board, action.responsibleId) : board.viewer.contributes),
		/** The placed days that can still go to another one */
		movable:
			isOpen(action) &&
			canEdit(board, action) &&
			action.responsibleId !== null &&
			mayPlan(board, action.responsibleId)
				? action.slots
						.map((slot) => slot.date)
						.filter((date) => isMovable(action, date, board.today))
				: [],
		action: viewAction(board, action),
		description: action.description,
		equipment: action.equipment.map((name, index) => ({
			id: inventory ? action.equipmentIds[index]! : null,
			name,
			done:
				isOpen(action) &&
				equipmentDone > 0 &&
				!action.equipmentLeftIds.includes(action.equipmentIds[index]!)
		})),
		watchers: action.watcherIds.flatMap((id) => personView(board, id) ?? []),
		children: childrenOf(board, action.id).map((child) => viewAction(board, child)),
		notes: notes.map(({ id, at, authorName, text }) => ({ id, at, authorName, text }))
	};
};

/** A button of the page: it stays on the page, with its way back */
const press = (run: (user: Reader, id: number) => Promise<unknown>, done: string) =>
	action(async (data, { locals, params, cookies }) => {
		const id = Number((params as { id: string }).id);
		await run(reader((locals as App.Locals).user), id);
		redirectWith(cookies, keepOrigin(data, `/actions/fiche/${id}`), done);
	});

export const actions = {
	start: press(startAction, 'Action en cours.'),
	take: press(takeAction, 'Vous êtes responsable de cette action.'),
	confirm: press(confirmProposal, 'Responsable validé.'),
	waive: press(waiveAction, 'Le projet peut s’en passer.'),
	chased: press((user, id) => addNote(user, id, 'Relance faite'), 'Relance notée.'),
	reopen: press(reopenAction, 'Action rouverte.')
};
