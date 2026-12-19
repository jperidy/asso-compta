import { redirect } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { getEmployee, setReminder } from '#lib/server/services/worktime';
import { pushPublicKey } from '#lib/server/services/push';
import { reader } from '#lib/server/worktime-pages';

export const load = async ({ locals }) => {
	const { employeeId } = await reader(locals.user);
	const employee = employeeId ? await getEmployee(employeeId) : null;
	if (!employee) redirect(303, '/mes-heures');
	return { reminder: employee.reminder, publicKey: await pushPublicKey() };
};

export const actions = {
	default: action(async (data, { locals, cookies }) => {
		const { employeeId } = await reader(locals.user);
		if (!employeeId) redirect(303, '/mes-heures');
		await setReminder(employeeId, data.get('reminder') === 'on');
		redirectWith(cookies, '/mes-heures', 'Rappel enregistré.');
	})
};
