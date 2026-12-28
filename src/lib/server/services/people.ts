import { isOpen } from '#lib/domain/actions';
import { today as currentDay } from '#lib/domain/dates';
import { isEnabled } from '#lib/domain/modules';
import { disabledModules } from '../organization';
import { viewerAmong, type Reader } from './team';
import { loadBoard } from './team-board';
import { accessOf, listEmployees, yearOf } from './worktime';

/** Everybody of the team on one page: for whoever manages the contracts, when they are followed here */
export async function peoplePath(user: Reader) {
	const worktime = isEnabled('/temps', await disabledModules());
	return worktime && (await accessOf(user)).director ? '/temps/personnes' : '/actions/personnes';
}

/** Those with a contract, then the volunteers and accounts that only the actions know */
export async function listPeople(user: Reader, now = currentDay()) {
	const board = isEnabled('/actions', await disabledModules()) ? await loadBoard(user, now) : null;
	const members =
		board && viewerAmong([...board.members.values()], user).director
			? [...board.members.values()]
			: null;
	const open = [...(board?.actions.values() ?? [])].filter(isOpen);
	const actionsOf = (memberId?: number) =>
		members && memberId ? open.filter((action) => action.responsibleId === memberId).length : null;
	const employees = await Promise.all(
		(await listEmployees()).map(async ({ id, active }) => {
			const report = (await yearOf(id, Number(now.slice(0, 4)), now))!;
			const { name, contracts } = report.employee;
			const member = members?.find((one) => one.employeeId === id);
			return {
				key: `e${id}`,
				href: `/temps/personnes/${id}`,
				name,
				active,
				contract: contracts[0] ?? null,
				situation: 'Sans contrat',
				leaveLeft: report.leaveDays - report.leaveTaken - report.leavePlanned,
				actions: actionsOf(member?.id)
			};
		})
	);
	const others = (members ?? [])
		.filter((member) => member.employeeId === null)
		.map((member) => ({
			key: `m${member.id}`,
			href: `/actions/personnes/${member.id}`,
			name: member.name,
			active: member.available,
			contract: null,
			situation: member.hasAccount ? 'Avec un compte, sans contrat' : 'Bénévole, sans compte',
			leaveLeft: null,
			actions: actionsOf(member.id)
		}));
	return { rows: [...employees, ...others], volunteers: members !== null };
}
