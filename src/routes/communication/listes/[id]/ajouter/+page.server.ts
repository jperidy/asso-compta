import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { listOr404, readListMembers } from '#lib/server/list-form';
import { addToMailingList } from '#lib/server/services/mail-lists';

export const load = async ({ params }) => {
	const { id, name, members } = await listOr404(params.id);
	return {
		list: { id, name },
		inside: members.flatMap((m) =>
			m.personId ? [`p${m.personId}`] : m.contactId ? [`c${m.contactId}`] : []
		)
	};
};

export const actions = {
	default: action(async (data, { cookies, params }) => {
		const added = await addToMailingList(Number(params.id), readListMembers(data));
		redirectWith(
			cookies,
			`/communication/listes/${params.id}`,
			added
				? `${added} membre${added > 1 ? 's' : ''} ajouté${added > 1 ? 's' : ''}.`
				: 'Déjà dans la liste : rien n’a changé.'
		);
	})
};
