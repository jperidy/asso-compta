import { readCriteria } from '#lib/server/audience-form';
import { redirectWith } from '#lib/server/flash';
import { action, parse, required } from '#lib/server/forms';
import { audienceChoices, getAudience, saveAudience } from '#lib/server/services/mail-audience';

export const load = async ({ params }) => {
	const [audience, choices] = await Promise.all([
		getAudience(Number(params.id)),
		audienceChoices()
	]);
	return { audience: { name: audience.name, criteria: audience.criteria }, choices };
};

export const actions = {
	default: action(async (data, { cookies, params }) => {
		const { name } = parse({ name: required }, data);
		await saveAudience(name, readCriteria(data), Number(params.id));
		redirectWith(cookies, '/communication/audiences', 'Audience enregistrée.');
	})
};
