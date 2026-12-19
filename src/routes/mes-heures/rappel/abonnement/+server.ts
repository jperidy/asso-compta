import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { sendPush, subscribe, unsubscribe } from '#lib/server/services/push';
import { reader } from '#lib/server/worktime-pages';

const body = z.object({
	endpoint: z.url().max(500),
	mode: z.enum(['on', 'off', 'test'])
});

export const POST = async ({ locals, request, url }) => {
	const { employeeId } = await reader(locals.user);
	if (!employeeId) error(403, 'Aucune fiche de temps n’est liée à votre compte.');
	const parsed = body.safeParse(await request.json().catch(() => null));
	if (!parsed.success) error(400, 'Demande illisible.');
	const { endpoint, mode } = parsed.data;
	if (mode === 'on') await subscribe(employeeId, endpoint);
	else if (mode === 'off') await unsubscribe(employeeId, endpoint);
	else {
		const status = await sendPush(endpoint, url.origin).catch(() => 0);
		return json({ ok: status >= 200 && status < 300 });
	}
	return json({ ok: true });
};
