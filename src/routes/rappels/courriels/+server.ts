import { error, json } from '@sveltejs/kit';
import { isReminderToken } from '#lib/server/services/push';
import { processQueue } from '#lib/server/services/mail-campaign';

// Called every few minutes by a scheduled task of the host, with the same secret as the evening reminders
const run = async ({ request }: { request: Request }) => {
	const given = /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')?.[1];
	if (!given || !(await isReminderToken(given))) error(403, 'Jeton refusé.');
	return json(await processQueue());
};

export const GET = run;
export const POST = run;
