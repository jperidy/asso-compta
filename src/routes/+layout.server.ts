import { disabledModules } from '#lib/server/organization';
import { takeFlash } from '#lib/server/flash';
import { hasArchives } from '#lib/server/services/archives';
import { countersFor, writeCookie } from '#lib/server/services/counters';
import { originParam } from '#lib/domain/navigation';
import { parseAccess } from '#lib/domain/permissions';
import { accessOf, canOpenWorktime } from '#lib/server/services/worktime';
import { itemKey, queueHref, queueOf } from '#lib/domain/queues';
import { queues, remainingIn } from '#lib/server/services/queues';

async function queueState(url: URL) {
	const queue = queueOf(url.searchParams.get(originParam));
	if (!queue) return null;
	const { next } = await remainingIn(queue.id, queue.skipped);
	const key = itemKey(url.pathname);
	return {
		title: queues[queue.id].title,
		remaining: next.length,
		skipHref: queueHref(queue.id, key ? [...queue.skipped, key] : queue.skipped),
		stopHref: queues[queue.id].list
	};
}

export const load = async ({ locals, cookies, url }) => {
	// Read on every navigation, going back in the history included: the confirmation of the task just
	// finished is in a cookie that only this load takes
	void url.pathname;
	// What the other applications have to do is none of the business of someone who only has the team one
	const office =
		locals.user && Object.keys(parseAccess(locals.user.access)).some((id) => id !== 'equipe');
	return {
		user: locals.user,
		worktime: locals.user ? await canOpenWorktime(locals.user) : false,
		ownTime: locals.user ? (await accessOf(locals.user)).employeeId !== null : false,
		flash: takeFlash(cookies),
		disabledModules: locals.user ? await disabledModules() : [],
		hasArchives: locals.user ? await hasArchives() : false,
		counters: office
			? await countersFor(locals.user!.access, Number(cookies.get(writeCookie)) || 0)
			: {},
		queue: office ? await queueState(url) : null
	};
};
