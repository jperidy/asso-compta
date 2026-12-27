import { redirect } from '@sveltejs/kit';
import { BusinessError } from '#lib/server/errors';
import { action } from '#lib/server/forms';
import { isMailConfigured } from '#lib/server/services/mail';
import { setSummary } from '#lib/server/services/team';
import { weekSummary } from '#lib/server/services/week-summary';
import { board as boardFor } from '#lib/server/team-pages';

export const load = async ({ locals, url }) => {
	const board = await boardFor(locals.user);
	const { viewer, members } = board;
	const asked = members.get(Number(url.searchParams.get('personne')));
	const member =
		(viewer.director && asked) || (viewer.memberId ? members.get(viewer.memberId) : undefined);
	if (!member) redirect(303, '/actions/pilotage');
	return {
		summary: weekSummary(board, member.id),
		person: member.id,
		own: member.id === viewer.memberId,
		receives: member.summary,
		email: member.email,
		configured: await isMailConfigured(),
		people: viewer.director
			? [...members.values()]
					.filter((one) => one.available)
					.map(({ id, name }): [number, string] => [id, name])
			: []
	};
};

export const actions = {
	default: action(async (data, { locals }) => {
		const { viewer } = await boardFor(locals.user);
		if (!viewer.memberId) throw new BusinessError('Votre compte ne fait pas partie de l’équipe.');
		const receives = data.get('receives') === '1';
		await setSummary(viewer.memberId, receives);
		return {
			done: receives
				? 'Vous recevrez le résumé chaque lundi.'
				: 'Vous ne recevrez plus le résumé par e-mail.'
		};
	})
};
