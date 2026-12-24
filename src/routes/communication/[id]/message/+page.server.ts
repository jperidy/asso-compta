import { renderMessage } from '#lib/domain/mail-template';
import { redirectWith } from '#lib/server/flash';
import { action, parse, text } from '#lib/server/forms';
import { brandOf, getCampaign, saveMessage } from '#lib/server/services/mail-campaign';

const read = (data: FormData) =>
	parse({ subject: text, preview: text, body: text, signer: text }, data);

const preview = async (input: ReturnType<typeof read>) =>
	renderMessage(await brandOf(), {
		...input,
		greeting: 'Bonjour,',
		unsubscribeUrl: '#',
		privacyUrl: ''
	});

export const load = async ({ params, locals }) => {
	const c = await getCampaign(Number(params.id));
	const input = {
		subject: c.subject,
		preview: c.preview,
		body: c.body,
		signer: c.signer || locals.user!.name
	};
	const rendered = await preview(input);
	return {
		id: c.id,
		draft: c.state === 'DRAFT',
		input,
		html: rendered.html,
		problems: rendered.problems
	};
};

export const actions = {
	save: action(async (data, { cookies, params }) => {
		await saveMessage(Number(params.id), read(data));
		redirectWith(cookies, `/communication/${params.id}`, 'Message enregistré.');
	}),
	preview: action(async (data) => {
		const input = read(data);
		const rendered = await preview(input);
		return { preview: { input, html: rendered.html, problems: rendered.problems } };
	})
};
