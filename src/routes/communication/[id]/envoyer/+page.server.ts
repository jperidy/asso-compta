import { redirectWith } from '#lib/server/flash';
import { clientAddress } from '#lib/server/auth';
import { action } from '#lib/server/forms';
import {
	blockers,
	confirmSender,
	getCampaign,
	passwordRequired,
	startSending,
	processQueue
} from '#lib/server/services/mail-campaign';
import { db } from '#lib/server/db';
import { senderOf } from '#lib/server/services/mail-sender';

export const load = async ({ params, locals }) => {
	const campaign = await getCampaign(Number(params.id));
	const org = await db().organization.findUniqueOrThrow({ where: { id: 1 } });
	const sender = await senderOf(campaign.senderId);
	const check = await blockers(campaign, locals.user!.id);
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
		password: await passwordRequired(campaign.id),
		threshold: org.mailPasswordAbove,
		minutes,
		replyTo: sender.replyTo,
		from: `${sender.name} <${sender.email}>`
	};
};

export const actions = {
	default: action(async (data, event) => {
		const { cookies, params, locals } = event;
		await confirmSender(
			Number(params.id),
			locals.user!.email,
			String(data.get('password') ?? ''),
			clientAddress(event)
		);
		await startSending(Number(params.id), locals.user!.id);
		// The first messages leave at once; the scheduled task (or the follow-up page) does the rest
		await processQueue({ seconds: 8 });
		redirectWith(cookies, `/communication/${params.id}`, 'Envoi lancé.');
	})
};
