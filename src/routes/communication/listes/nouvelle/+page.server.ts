import { localPath, originParam, withChoice } from '#lib/domain/navigation';
import { redirectWith } from '#lib/server/flash';
import { action, parse, required } from '#lib/server/forms';
import { readListMembers } from '#lib/server/list-form';
import { createMailingList } from '#lib/server/services/mail-lists';

export const actions = {
	default: action(async (data, { cookies }) => {
		const { name } = parse({ name: required }, data);
		const { id, added } = await createMailingList(name, readListMembers(data));
		const origin = withChoice(localPath(data.get(originParam)), 'liste', id);
		redirectWith(
			cookies,
			origin ?? `/communication/listes/${id}`,
			`Liste « ${name} » créée, ${added} membre${added > 1 ? 's' : ''}.`
		);
	})
};
