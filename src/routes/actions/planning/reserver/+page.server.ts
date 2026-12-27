import { error } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, date, id, parse, required } from '#lib/server/forms';
import { plural } from '#lib/domain/actions';
import { mayPlan, reserveTime } from '#lib/server/services/planning';
import { board as boardFor, effort, reader } from '#lib/server/team-pages';
import { weekStart } from '#lib/domain/worktime';

export const load = async ({ locals }) => {
	const board = await boardFor(locals.user);
	const people = [...board.members.values()].filter(
		(member) => member.employeeId !== null && member.available && mayPlan(board, member.id)
	);
	if (!people.length) {
		error(403, 'Réserver du temps concerne les personnes qui ont des heures au planning.');
	}
	const own = people.find((member) => member.id === board.viewer.memberId);
	return {
		today: board.today,
		people: people.map(({ id: value, name }): [number, string] => [value, name]),
		person: own?.id ?? (people.length === 1 ? people[0]!.id : null)
	};
};

export const actions = {
	default: action(async (data, { locals, cookies }) => {
		const input = parse({ memberId: id, label: required, from: date, to: date }, data);
		const minutes = effort(data, 'minutes', 'Durée par jour') ?? 0;
		const count = await reserveTime(reader(locals.user), { ...input, minutes });
		redirectWith(
			cookies,
			cameFrom(data, `/actions/planning?semaine=${weekStart(input.from)}`),
			`Temps réservé sur ${plural(count, 'jour')}.`
		);
	})
};
