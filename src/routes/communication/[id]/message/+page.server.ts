import { renderMessage } from '#lib/domain/mail-template';
import { redirectWith } from '#lib/server/flash';
import { action, parse, text } from '#lib/server/forms';
import { listSenders } from '#lib/server/services/mail-sender';
import { z } from 'zod';
import { brandOf, getCampaign, saveMessage } from '#lib/server/services/mail-campaign';

const read = (data: FormData) =>
	parse(
		{
			subject: text,
			preview: text,
			body: text,
			signer: text,
			senderId: z.coerce.number().int().min(0)
		},
		data
	);

export const load = async ({ params, locals }) => {
	const c = await getCampaign(Number(params.id));
	const input = {
		subject: c.subject,
		preview: c.preview,
		body: c.body,
		signer: c.signer || locals.user!.name
	};
	const brand = await brandOf(undefined, true);
	const rendered = renderMessage(brand, {
		...input,
		greeting: 'Bonjour,',
		unsubscribeUrl: '#',
		privacyUrl: ''
	});
	const senders = await listSenders();
	const senderId = c.senderId ?? senders.find((s) => s.isDefault)?.id ?? 0;
	return {
		id: c.id,
		draft: c.state === 'DRAFT',
		input,
		brand,
		html: rendered.html,
		senders,
		senderId
	};
};

export const actions = {
	save: action(async (data, { cookies, params }) => {
		const { senderId, ...message } = read(data);
		await saveMessage(Number(params.id), { ...message, senderId: senderId || null });
		redirectWith(cookies, `/communication/${params.id}`, 'Message enregistré.');
	})
};
