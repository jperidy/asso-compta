import { error, json } from '@sveltejs/kit';
import { today } from '#lib/domain/dates';
import { backupIfDue, backupWatch } from '#lib/server/backup';
import { isReminderToken, sendEveningReminders } from '#lib/server/services/push';
import { refreshSchoolHolidaysIfDue } from '#lib/server/services/school-holidays';
import { sendWeeklySummaries } from '#lib/server/services/week-summary';

// Called each evening by a scheduled task of the host; the secret is in Réglages > Rappels du soir
const run = async ({ request, url }: { request: Request; url: URL }) => {
	// Never in the address: it would end up in the access logs of the host
	const given = /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')?.[1];
	if (!given || !(await isReminderToken(given))) error(403, 'Jeton refusé.');
	// The host calls this each day: the one moment where a backup is made even if nobody visits
	const backup = await backupIfDue();
	await backupWatch(url.origin);
	const reminders = await sendEveningReminders(today(), url.origin);
	// Already sent in the morning where the queue of e-mails is called every few minutes
	const summaries = await sendWeeklySummaries(url.origin);
	await refreshSchoolHolidaysIfDue();
	return json({ ...reminders, backup, summaries });
};

export const GET = run;
export const POST = run;
