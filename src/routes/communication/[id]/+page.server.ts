import { error } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { clientAddress } from '#lib/server/auth';
import { action } from '#lib/server/forms';
import { BusinessError } from '#lib/server/errors';
import { db } from '#lib/server/db';
import {
	blockers,
	cancelSending,
	deleteDraft,
	duplicateCampaign,
	getCampaign,
	publicOf,
	hashOf,
	pauseSending,
	processQueue,
	recipientCounts,
	confirmSender,
	passwordRequired,
	resumeSending,
	sendingErrors,
	sendingStats,
	testStatus
} from '#lib/server/services/mail-campaign';
import { listAudiences } from '#lib/server/services/mail-audience';
import { listMailingLists } from '#lib/server/services/mail-lists';
import { senderOf } from '#lib/server/services/mail-sender';

export const load = async ({ params, locals }) => {
	const id = Number(params.id);
	let campaign = await getCampaign(id).catch((e) => {
		if (e instanceof BusinessError) error(404, e.message);
		throw e;
	});
	// Without the scheduled task of the host, someone looking at the follow-up moves the sending on
	if (campaign.state === 'SENDING') {
		await processQueue({ seconds: 8 });
		campaign = await getCampaign(id);
	}
	const chosen = publicOf(campaign);
	const [audiences, lists] = await Promise.all([listAudiences(), listMailingLists()]);
	const draft = campaign.state === 'DRAFT';
	return {
		campaign: {
			...campaign,
			hash: hashOf(campaign),
			body: undefined,
			renderedHtml: undefined,
			renderedText: undefined,
			bodyLength: campaign.body.length,
			firstLine: campaign.body
				.replace(/[#>*_[\]]/g, '')
				.trim()
				.slice(0, 120)
		},
		sender: await senderOf(campaign.senderId),
		publics: [
			...lists.filter((l) => chosen.lists.includes(l.id)),
			...audiences.filter((a) => chosen.audiences.includes(a.id))
		].map((p) => p.name),
		counts: await recipientCounts(id),
		password: campaign.state === 'PAUSED' && (await passwordRequired(id)),
		test: await testStatus(campaign),
		check: draft ? await blockers(campaign, locals.user!.id) : null,
		stats: draft ? null : await sendingStats(id),
		errors:
			campaign.state === 'DRAFT'
				? []
				: (await sendingErrors(id)).map((r) => ({
						id: r.id,
						email: r.address.email,
						reason: r.reason
					})),
		cron:
			(
				await db().mailRecipient.findFirst({
					where: { campaignId: id, state: 'SENT' },
					orderBy: { id: 'desc' }
				})
			)?.sentAt ?? null
	};
};

export const actions = {
	remove: action(async (_d, { cookies, params }) => {
		await deleteDraft(Number(params.id));
		redirectWith(cookies, '/communication', 'Brouillon supprimé.');
	}),
	duplicate: action(async (_d, { cookies, params, locals }) => {
		const copy = await duplicateCampaign(Number(params.id), locals.user!.id);
		redirectWith(cookies, `/communication/${copy.id}`, 'Message dupliqué en brouillon.');
	}),
	pause: action(async (_d, { cookies, params }) => {
		await pauseSending(Number(params.id));
		redirectWith(cookies, `/communication/${params.id}`, 'Envoi suspendu.');
	}),
	resume: action(async (data, event) => {
		const { cookies, params, locals } = event;
		await confirmSender(
			Number(params.id),
			locals.user!.email,
			String(data.get('password') ?? ''),
			clientAddress(event)
		);
		await resumeSending(Number(params.id), locals.user!.id);
		redirectWith(cookies, `/communication/${params.id}`, 'Envoi repris.');
	}),
	cancel: action(async (_d, { cookies, params }) => {
		await cancelSending(Number(params.id));
		redirectWith(
			cookies,
			`/communication/${params.id}`,
			'Envoi annulé : les messages non partis ne partiront pas.'
		);
	})
};
