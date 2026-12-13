import { action, id, parse } from '#lib/server/forms';
import { addContract, removeContract } from '#lib/server/services/worktime';
import { employeeFor, readContract } from '#lib/server/worktime-pages';

export const load = async ({ locals, params }) => ({
	employee: (await employeeFor(locals.user, params.id, 'director')).employee
});

export const actions = {
	add: action(async (data, { locals, params }) => {
		const { employee } = await employeeFor(locals.user, params.id!, 'director');
		await addContract(employee.id, readContract(data));
		return { done: 'Contrat ajouté.' };
	}),
	remove: action(async (data, { locals, params }) => {
		const { employee } = await employeeFor(locals.user, params.id!, 'director');
		await removeContract(employee.id, parse({ contract: id }, data).contract);
		return { done: 'Contrat retiré.' };
	})
};
