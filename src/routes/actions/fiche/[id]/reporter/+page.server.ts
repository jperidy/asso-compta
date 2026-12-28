import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { formatEffort, isOpen } from '#lib/domain/actions';
import { addDays, isIsoDate } from '#lib/domain/dates';
import { capitalize } from '#lib/domain/day-names';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, date, parse } from '#lib/server/forms';
import { mayPlan, postponeAction } from '#lib/server/services/planning';
import { waitingFor } from '#lib/server/services/team-board';
import { actionPage, effort, reader } from '#lib/server/team-pages';

export const load = async ({ locals, params, url }) => {
	const { board, action } = await actionPage(locals.user, params.id, 'edit');
	if (!isOpen(action)) error(409, 'Rouvrez l’action avant de la reporter.');
	const slot = action.slots.find((one) => one.date === url.searchParams.get('du'));
	if (slot && !mayPlan(board, action.responsibleId!)) {
		error(403, 'Vous ne pouvez pas placer du travail pour cette personne.');
	}
	if (!slot && !action.dueDate) error(409, 'Cette action n’a pas encore de date.');
	const asked = url.searchParams.get('au') ?? '';
	const planned = slot?.date ?? action.dueDate;
	const least = planned >= board.today ? addDays(planned, 1) : board.today;
	return {
		id: action.id,
		title: action.title,
		waiting: waitingFor(board, action.id).map(({ title, dueDate }) => ({ title, dueDate })),
		/** The day whose work is put off; empty for the due date */
		from: slot?.date ?? '',
		planned,
		least,
		to: isIsoDate(asked) && asked >= least ? asked : least,
		started: action.status === 'DOING' || action.lateSince !== '',
		/** Already late for that reason: only the time left is asked, unless the direction corrects it */
		asks: !action.lateSince || board.viewer.director,
		dueDate: slot && !action.dueFollows ? action.dueDate : '',
		estimate: formatEffort(action.estimatedMinutes)
	};
};

export const actions = {
	default: action(async (data, { locals, params, cookies }) => {
		const id = Number(params.id);
		const { to, started } = parse(
			{ to: date, started: z.enum(['oui', 'non'], 'Dites si elle a déjà commencé.') },
			data
		);
		const done = await postponeAction(reader(locals.user), id, {
			from: String(data.get('from') ?? ''),
			to,
			started: started === 'oui',
			moveDue: data.has('moveDue'),
			remainingMinutes: started === 'oui' ? effort(data, 'remaining', 'Temps restant') : null
		});
		redirectWith(cookies, cameFrom(data, `/actions/fiche/${id}`), `${capitalize(done)}.`);
	})
};
