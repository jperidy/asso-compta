import { readCriteria } from '#lib/server/audience-form';
import { redirectWith } from '#lib/server/flash';
import { action, parse, required } from '#lib/server/forms';
import { audienceChoices, saveAudience } from '#lib/server/services/mail-audience';

export const load = async () => ({ choices: await audienceChoices() });

export const actions = {
	default: action(async (data, { cookies }) => {
		const { name } = parse({ name: required }, data);
		await saveAudience(name, readCriteria(data));
		redirectWith(cookies, '/communication/audiences', 'Audience enregistrée.');
	})
};
