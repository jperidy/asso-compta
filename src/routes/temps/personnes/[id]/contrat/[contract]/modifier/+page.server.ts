import { error } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { updateContract } from '#lib/server/services/worktime';
import { employeeFor, readContract } from '#lib/server/worktime-pages';

async function target(
	user: Parameters<typeof employeeFor>[0],
	params: { id?: string; contract?: string }
) {
	const { employee } = await employeeFor(user, params.id!, 'director');
	const contract = employee.contracts.find((item) => item.id === Number(params.contract));
	if (!contract) error(404, 'Contrat introuvable.');
	return { employee, contract };
}

export const load = async ({ locals, params }) => target(locals.user, params);

export const actions = {
	default: action(async (data, { locals, params, cookies }) => {
		const { employee, contract } = await target(locals.user, params);
		await updateContract(employee.id, contract.id, readContract(data));
		redirectWith(cookies, `/temps/personnes/${employee.id}`, 'Contrat mis à jour.');
	})
};
