import { redirect } from '@sveltejs/kit';
import { isOpen } from '#lib/domain/actions';
import { isMailConfigured } from '#lib/server/services/mail';
import { peoplePath } from '#lib/server/services/people';
import { directorBoard, reader } from '#lib/server/team-pages';

export const load = async ({ locals, url }) => {
	const board = await directorBoard(locals.user);
	const path = await peoplePath(reader(locals.user));
	if (path !== url.pathname) redirect(303, path);
	const open = [...board.actions.values()].filter(isOpen);
	return {
		configured: await isMailConfigured(),
		people: [...board.members.values()].map((member) => ({
			...member,
			open: open.filter((action) => action.responsibleId === member.id).length
		}))
	};
};
