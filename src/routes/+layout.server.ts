import { disabledModules } from '#lib/server/organization';
import { takeFlash } from '#lib/server/flash';
import { hasArchives } from '#lib/server/services/archives';
import { cachedMenuCounters, writeCookie } from '#lib/server/services/counters';
import { originParam } from '#lib/domain/navigation';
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

export const load = async ({ locals, cookies, url }) => ({
	user: locals.user,
	flash: takeFlash(cookies),
	disabledModules: locals.user ? await disabledModules() : [],
	hasArchives: locals.user ? await hasArchives() : false,
	counters: locals.user ? await cachedMenuCounters(Number(cookies.get(writeCookie)) || 0) : {},
	queue: locals.user ? await queueState(url) : null
});
