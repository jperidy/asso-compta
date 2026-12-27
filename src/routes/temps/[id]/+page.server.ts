import { misplacedText } from '#lib/server/services/planning';
import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { employeeFor } from '#lib/server/worktime-pages';
import { employeeView, enterFromForm } from '#lib/server/worktime-view';

export const load = ({ locals, params, url }) => employeeView(locals.user, params.id, url);

export const actions = {
	default: action(async (data, { locals, params, cookies, url }) => {
		const { employee } = await employeeFor(locals.user, params.id!, 'read');
		const changed = await enterFromForm(locals.user!, data);
		const toMove = changed ? await misplacedText(locals.user, employee.id) : '';
		redirectWith(
			cookies,
			`/temps/${employee.id}${url.search}`,
			changed ? `${changed} journée(s) enregistrée(s).${toMove}` : 'Aucune journée modifiée.'
		);
	})
};
