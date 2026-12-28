import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { addContract } from '#lib/server/services/worktime';
import { employeeFor, readContract } from '#lib/server/worktime-pages';

export const load = async ({ locals, params }) => {
	const { employee } = await employeeFor(locals.user, params.id, 'director');
	return { id: employee.id, name: employee.name };
};

export const actions = {
	default: action(async (data, { locals, params, cookies }) => {
		const { employee } = await employeeFor(locals.user, params.id!, 'director');
		const { isBack } = await addContract(employee.id, readContract(data));
		redirectWith(
			cookies,
			`/temps/personnes/${employee.id}`,
			isBack
				? `Contrat ajouté : ${employee.name} fait de nouveau partie de l’équipe.`
				: 'Contrat ajouté.'
		);
	})
};
