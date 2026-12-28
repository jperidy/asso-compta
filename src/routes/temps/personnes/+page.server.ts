import { today } from '#lib/domain/dates';
import { listPeople } from '#lib/server/services/people';
import { reader } from '#lib/server/team-pages';
import { directorOnly } from '#lib/server/worktime-pages';

export const load = async ({ locals }) => {
	await directorOnly(locals.user);
	return { today: today(), ...(await listPeople(reader(locals.user))) };
};
