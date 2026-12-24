import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import {
	blockers,
	getCampaign,
	startSending,
	processQueue
} from '#lib/server/services/mail-campaign';
import { db } from '#lib/server/db';

export const load = async ({ params }) => {
	const campaign = await getCampaign(Number(params.id));
	const org = await db().organization.findUniqueOrThrow({ where: { id: 1 } });
	const check = await blockers(campaign);
	const previous = await db().mailCampaign.count({
		where: { state: { in: ['SENT', 'SENDING', 'PAUSED'] } }
	});
	const minutes = Math.max(1, Math.ceil((check.counts.kept * (org.mailDelayMs + 1500)) / 60_000));
	return {
		id: campaign.id,
		subject: campaign.subject,
		draft: campaign.state === 'DRAFT',
		counts: check.counts,
		stops: check.stops,
		warnings: check.warnings,
		first: previous === 0,
		minutes,
		replyTo: org.mailReplyTo || org.email,
		from: org.smtpFrom
	};
};

export const actions = {
	default: action(async (_d, { cookies, params }) => {
		await startSending(Number(params.id));
		// The first messages leave at once; the scheduled task (or the follow-up page) does the rest
		await processQueue({ seconds: 8 });
		redirectWith(cookies, `/communication/${params.id}`, 'Envoi lancé.');
	})
};
