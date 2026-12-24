import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { getCampaign, setAudiences } from '#lib/server/services/mail-campaign';
import { listAudiences } from '#lib/server/services/mail-audience';

export const load = async ({ params }) => {
	const campaign = await getCampaign(Number(params.id));
	return {
		subject: campaign.subject,
		id: campaign.id,
		draft: campaign.state === 'DRAFT',
		chosen: campaign.audienceIds.split(',').map(Number).filter(Boolean),
		audiences: (await listAudiences()).map((a) => ({
			id: a.id,
			name: a.name,
			summary: a.summary,
			count: a.count,
			predefined: a.predefined
		}))
	};
};

export const actions = {
	default: action(async (data, { cookies, params }) => {
		const ids = data.getAll('audience').map(Number).filter(Number.isInteger);
		const resolved = await setAudiences(Number(params.id), ids);
		redirectWith(
			cookies,
			`/communication/${params.id}/destinataires`,
			`${resolved.addresses.length} adresses retenues${resolved.withoutAddress ? `, ${resolved.withoutAddress} personnes sans adresse` : ''}. Vérifiez-les maintenant.`
		);
	})
};
