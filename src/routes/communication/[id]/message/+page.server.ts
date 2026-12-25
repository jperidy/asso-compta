import { renderMessage } from '#lib/domain/mail-template';
import { redirectWith } from '#lib/server/flash';
import { action, parse, text } from '#lib/server/forms';
import { brandOf, getCampaign, saveMessage } from '#lib/server/services/mail-campaign';

const read = (data: FormData) =>
	parse({ subject: text, preview: text, body: text, signer: text }, data);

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
	return { id: c.id, draft: c.state === 'DRAFT', input, brand, html: rendered.html };
};

export const actions = {
	save: action(async (data, { cookies, params }) => {
		await saveMessage(Number(params.id), read(data));
		redirectWith(cookies, `/communication/${params.id}`, 'Message enregistré.');
	})
};
