import { redirect } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { misplacedText } from '#lib/server/services/planning';
import { reader } from '#lib/server/worktime-pages';
import { employeeView, enterFromForm } from '#lib/server/worktime-view';

export const load = async ({ locals, url }) => {
	const { employeeId } = await reader(locals.user);
	if (!employeeId) redirect(303, '/mes-heures');
	return employeeView(locals.user, String(employeeId), url);
};

export const actions = {
	default: action(async (data, { locals, cookies, url }) => {
		const { employeeId } = await reader(locals.user);
		const changed = await enterFromForm(locals.user!, data);
		const toMove = changed && employeeId ? await misplacedText(locals.user, employeeId) : '';
		redirectWith(
			cookies,
			`/mes-heures/calendrier${url.search}`,
			changed ? `${changed} journée(s) enregistrée(s).${toMove}` : 'Aucune journée modifiée.'
		);
	})
};
