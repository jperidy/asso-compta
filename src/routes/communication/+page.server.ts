import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { createCampaign, listCampaigns } from '#lib/server/services/mail-campaign';

export const load = async () => ({ campaigns: await listCampaigns() });

export const actions = {
	create: action(async (_data, { cookies, locals }) => {
		const campaign = await createCampaign(locals.user!.id);
		redirectWith(cookies, `/communication/${campaign.id}`, 'Brouillon créé.');
	})
};
