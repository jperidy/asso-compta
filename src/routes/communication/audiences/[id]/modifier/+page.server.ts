import { readCriteria } from '#lib/server/audience-form';
import { redirectWith } from '#lib/server/flash';
import { action, parse, required } from '#lib/server/forms';
import { emptyCriteria } from '#lib/domain/mail-audience';
import { getAudience, listGroups, saveAudience } from '#lib/server/services/mail-audience';
import { availableYears } from '#lib/server/services/members';

export const load = async ({ params }) => {
	const audience = await getAudience(Number(params.id));
	return {
		audience: {
			id: audience.id,
			name: audience.name,
			criteria: audience.criteria,
			predefined: audience.predefined
		},
		empty: emptyCriteria,
		years: await availableYears(),
		groups: (await listGroups()).map((g) => ({ id: g.id, name: g.name }))
	};
};

export const actions = {
	default: action(async (data, { cookies, params }) => {
		const { name } = parse({ name: required }, data);
		await saveAudience(name, readCriteria(data), Number(params.id));
		redirectWith(cookies, '/communication/audiences', 'Audience enregistrée.');
	})
};
