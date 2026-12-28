import { today } from '#lib/domain/dates';
import { leaveText } from '#lib/domain/worktime';
import { action, id, parse } from '#lib/server/forms';
import { accounts, removeContract, yearOf } from '#lib/server/services/worktime';
import { isEnabled } from '#lib/domain/modules';
import { levelOnApp } from '#lib/domain/permissions';
import { disabledModules } from '#lib/server/organization';
import { listMembers } from '#lib/server/services/team';
import { reader } from '#lib/server/team-pages';
import { employeeFor } from '#lib/server/worktime-pages';

export const load = async ({ locals, params }) => {
	const { employee } = await employeeFor(locals.user, params.id, 'director');
	const report = (await yearOf(employee.id, Number(today().slice(0, 4))))!;
	const account = (await accounts()).find((one) => one.id === employee.userId);
	const user = reader(locals.user);
	const followed =
		isEnabled('/actions', await disabledModules()) &&
		levelOnApp(user.access, 'actions') === 'write';
	const member = followed
		? (await listMembers()).find((one) => one.employeeId === employee.id)
		: undefined;
	return {
		/** Where the weekly summary goes, and whether actions are offered to them */
		member: member ? { id: member.id, email: member.email, summary: member.summary } : null,
		employee,
		account: account ? `${account.name} (${account.email})` : '',
		leaveLeft: report.leaveDays - report.leaveTaken - report.leavePlanned,
		leaveNote: leaveText(report)
	};
};

export const actions = {
	remove: action(async (data, { locals, params }) => {
		const { employee } = await employeeFor(locals.user, params.id!, 'director');
		await removeContract(employee.id, parse({ contract: id }, data).contract);
		return { done: 'Contrat retiré.' };
	})
};
