import { isOpen } from '#lib/domain/actions';
import { directorBoard } from '#lib/server/team-pages';

export const load = async ({ locals }) => {
	const board = await directorBoard(locals.user);
	const open = [...board.actions.values()].filter(isOpen);
	return {
		people: [...board.members.values()].map((member) => ({
			...member,
			open: open.filter((action) => action.responsibleId === member.id).length
		}))
	};
};
