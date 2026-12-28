import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { accounts, createEmployee } from '#lib/server/services/worktime';
import { directorOnly, readContract, readEmployee } from '#lib/server/worktime-pages';

export const load = async ({ locals }) => {
	await directorOnly(locals.user);
	return {
		accounts: (await accounts())
			.filter((account) => !account.employeeName)
			.map(({ id, name, email }) => ({ id, name: `${name} (${email})` }))
	};
};

export const actions = {
	default: action(async (data, { locals, cookies }) => {
		await directorOnly(locals.user);
		const employee = await createEmployee(readEmployee(data), readContract(data));
		redirectWith(cookies, `/temps/personnes/${employee.id}`, 'Personne ajoutée à l’équipe.');
	})
};
