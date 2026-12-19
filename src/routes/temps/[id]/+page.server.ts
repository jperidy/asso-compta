import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { employeeFor } from '#lib/server/worktime-pages';
import { employeeView, enterFromForm } from '#lib/server/worktime-view';

export const load = ({ locals, params, url }) => employeeView(locals.user, params.id, url);

export const actions = {
	default: action(async (data, { locals, params, cookies, url }) => {
		const { employee } = await employeeFor(locals.user, params.id!, 'read');
		const changed = await enterFromForm(locals.user!, data);
		redirectWith(
			cookies,
			`/temps/${employee.id}${url.search}`,
			changed ? `${changed} journée(s) enregistrée(s).` : 'Aucune journée modifiée.'
		);
	})
};
