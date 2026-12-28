import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { accounts, updateEmployee } from '#lib/server/services/worktime';
import { employeeFor, readEmployee } from '#lib/server/worktime-pages';

export const load = async ({ locals, params }) => {
	const { employee } = await employeeFor(locals.user, params.id, 'director');
	return {
		employee,
		accounts: (await accounts())
			.filter((account) => !account.employeeName || account.id === employee.userId)
			.map(({ id, name, email }) => ({ id, name: `${name} (${email})` }))
	};
};

export const actions = {
	default: action(async (data, { locals, params, cookies }) => {
		const { employee } = await employeeFor(locals.user, params.id!, 'director');
		await updateEmployee(employee.id, readEmployee(data));
		redirectWith(cookies, `/temps/personnes/${employee.id}`, 'Fiche mise à jour.');
	})
};
