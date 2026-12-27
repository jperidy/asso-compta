import { isOpen, minutesLeft } from '#lib/domain/actions';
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
import type { Reader } from '#lib/server/services/team';
import { canEdit, childrenOf, personView, viewAction } from '#lib/server/services/team-board';
import { actionPage, reader } from '#lib/server/team-pages';

export const load = async ({ locals, params }) => {
	const { board, action } = await actionPage(locals.user, params.id);
	const notes = await notesOf(action.id);
	const inventory =
		canSee(locals.user!.access, '/inventaire') && isEnabled('/inventaire', await disabledModules());
	return {
		today: board.today,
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
			name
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
	waive: press(waiveAction, 'L’événement peut s’en passer.'),
	chased: press((user, id) => addNote(user, id, 'Relance faite'), 'Relance notée.'),
	reopen: press(reopenAction, 'Action rouverte.')
};
