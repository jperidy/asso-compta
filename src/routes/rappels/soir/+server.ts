import { error, json } from '@sveltejs/kit';
import { today } from '#lib/domain/dates';
import { isReminderToken, sendEveningReminders } from '#lib/server/services/push';

// Called each evening by a scheduled task of the host; the secret is in Réglages > Rappels du soir
const run = async ({ request, url }: { request: Request; url: URL }) => {
	const bearer = /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')?.[1];
	const given = bearer ?? url.searchParams.get('jeton') ?? '';
	if (!given || !(await isReminderToken(given))) error(403, 'Jeton refusé.');
	return json(await sendEveningReminders(today(), url.origin));
};

export const GET = run;
export const POST = run;
