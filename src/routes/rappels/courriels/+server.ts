import { error, json } from '@sveltejs/kit';
import { isReminderToken } from '#lib/server/services/push';
import { sendWeeklySummaries } from '#lib/server/services/week-summary';
import { processQueue } from '#lib/server/services/mail-campaign';

// Called every few minutes by a scheduled task of the host, with the same secret as the evening reminders
const run = async ({ request, url }: { request: Request; url: URL }) => {
	const given = /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')?.[1];
	if (!given || !(await isReminderToken(given))) error(403, 'Jeton refusé.');
	const queue = await processQueue();
	return json({ ...queue, summaries: await sendWeeklySummaries(url.origin) });
};

export const GET = run;
export const POST = run;
