import { isOpen } from '#lib/domain/actions';
import { isMailConfigured } from '#lib/server/services/mail';
import { directorBoard } from '#lib/server/team-pages';

export const load = async ({ locals }) => {
	const board = await directorBoard(locals.user);
	const open = [...board.actions.values()].filter(isOpen);
	return {
		configured: await isMailConfigured(),
		people: [...board.members.values()].map((member) => ({
			...member,
			open: open.filter((action) => action.responsibleId === member.id).length
		}))
	};
};
