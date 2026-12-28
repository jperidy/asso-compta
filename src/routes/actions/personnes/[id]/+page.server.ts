import { error } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action, id, parse } from '#lib/server/forms';
import { peoplePath } from '#lib/server/services/people';
import { linkAccount, mayLinkEmployee, updateMember, type Reader } from '#lib/server/services/team';
import { contactChoices, directorBoard, reader, readMember } from '#lib/server/team-pages';

const backOf = async (user: Reader, { employeeId }: { employeeId: number | null }) => {
	const list = await peoplePath(user);
	return employeeId && list.startsWith('/temps') ? `${list}/${employeeId}` : list;
};

export const load = async ({ locals, params }) => {
	const board = await directorBoard(locals.user);
	const member = board.members.get(Number(params.id));
	if (!member) error(404, 'Cette personne n’existe pas.');
	return {
		back: await backOf(reader(locals.user), member),
		member,
		contacts: await contactChoices(reader(locals.user), board, member.personId),
		/** Accounts nobody of the team has yet, except those which came by themselves */
		accounts:
			member.userId === null && (member.employeeId === null || mayLinkEmployee(reader(locals.user)))
				? [...board.members.values()]
						.filter((one) => one.userId !== null && (!one.employeeId || !member.employeeId))
						.map(({ userId, name, email }) => ({ id: userId!, name: `${name} (${email})` }))
				: []
	};
};

export const actions = {
	save: action(async (data, { locals, params, cookies }) => {
		await directorBoard(locals.user);
		const member = await updateMember(Number(params.id), readMember(data));
		redirectWith(
			cookies,
			await backOf(reader(locals.user), member),
			`Fiche de ${member.name} enregistrée.`
		);
	}),
	link: action(async (data, { locals, params, cookies }) => {
		await directorBoard(locals.user);
		await linkAccount(reader(locals.user), Number(params.id), parse({ userId: id }, data).userId);
		redirectWith(
			cookies,
			await peoplePath(reader(locals.user)),
			'Compte relié : les deux fiches n’en font qu’une.'
		);
	})
};
