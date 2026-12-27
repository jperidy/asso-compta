import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { addMember } from '#lib/server/services/team';
import { contactChoices, directorBoard, reader, readMember } from '#lib/server/team-pages';

export const load = async ({ locals }) => {
	const board = await directorBoard(locals.user);
	return { contacts: await contactChoices(reader(locals.user), board) };
};

export const actions = {
	default: action(async (data, { locals, cookies }) => {
		await directorBoard(locals.user);
		const member = await addMember(readMember(data));
		redirectWith(cookies, '/actions/personnes', `${member.name} peut recevoir des actions.`);
	})
};
