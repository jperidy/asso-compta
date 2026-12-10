import { error, redirect } from '@sveltejs/kit';
import { canSee } from '#lib/domain/permissions';
import { isQueueId, queueHref, skippedIds } from '#lib/domain/queues';
import { withOrigin } from '#lib/domain/navigation';
import { redirectWith } from '#lib/server/flash';
import { queues, remainingIn } from '#lib/server/services/queues';

export const load = async ({ params, url, locals, cookies }) => {
	if (!isQueueId(params.file)) error(404, 'Cette liste n’existe pas.');
	const queue = queues[params.file];
	const user = locals.user!;
	if (!canSee(user.role, user.permissions, queue.list)) {
		error(403, 'Vous n’avez pas accès à cette partie de l’application.');
	}
	const skipped = skippedIds(url.searchParams.get('sauf'));
	const { next } = await remainingIn(params.file, skipped);
	const first = next[0];
	if (!first) {
		redirectWith(
			cookies,
			'/',
			skipped.length ? 'Il ne reste que ce que vous avez laissé de côté.' : 'Tout est traité.'
		);
	}
	redirect(303, withOrigin(first, queueHref(params.file, skipped)));
};
