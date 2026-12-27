import { formatEffort } from '#lib/domain/actions';
import { isEnabled } from '#lib/domain/modules';
import { canSee } from '#lib/domain/permissions';
import { disabledModules } from '#lib/server/organization';
import { misplacedMinutes } from '#lib/server/services/planning';
import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { employeeFor } from '#lib/server/worktime-pages';
import { employeeView, enterFromForm } from '#lib/server/worktime-view';

export const load = ({ locals, params, url }) => employeeView(locals.user, params.id, url);

export const actions = {
	default: action(async (data, { locals, params, cookies, url }) => {
		const { employee } = await employeeFor(locals.user, params.id!, 'read');
		const changed = await enterFromForm(locals.user!, data);
		const { user } = locals;
		const misplaced =
			changed &&
			user &&
			canSee(user.access, '/actions') &&
			isEnabled('/actions', await disabledModules())
				? await misplacedMinutes(user, employee.id)
				: 0;
		const toMove = misplaced
			? ` ${formatEffort(misplaced)} d’actions sont placées des jours sans heures : replacez-les dans Équipe, « Agenda et temps ».`
			: '';
		redirectWith(
			cookies,
			`/temps/${employee.id}${url.search}`,
			changed ? `${changed} journée(s) enregistrée(s).${toMove}` : 'Aucune journée modifiée.'
		);
	})
};
