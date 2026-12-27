import { redirect } from '@sveltejs/kit';
import { withOrigin } from '#lib/domain/navigation';
import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { getCampaign, publicOf, setPublic } from '#lib/server/services/mail-campaign';
import { listAudiences } from '#lib/server/services/mail-audience';
import { listMailingLists } from '#lib/server/services/mail-lists';

export const load = async ({ params, url }) => {
	const campaign = await getCampaign(Number(params.id));
	const ticked = (name: string) => url.searchParams.getAll(name).map(Number);
	// Back from creating a list or an audience: what was ticked, and the new one
	const back = ['liste', 'audience'].some((name) => url.searchParams.has(name));
	return {
		subject: campaign.subject,
		id: campaign.id,
		draft: campaign.state === 'DRAFT',
		chosen: back ? { lists: ticked('liste'), audiences: ticked('audience') } : publicOf(campaign),
		lists: await listMailingLists(),
		audiences: (await listAudiences()).map((a) => ({
			id: a.id,
			name: a.name,
			summary: a.summary,
			count: a.count
		}))
	};
};

export const actions = {
	default: action(async (data, { cookies, params }) => {
		const ids = (name: string) => data.getAll(name).map(Number).filter(Number.isInteger);
		const create = data.get('creer');
		if (create) {
			const kept = new URLSearchParams([
				...ids('list').map((id) => ['liste', String(id)]),
				...ids('audience').map((id) => ['audience', String(id)])
			]);
			redirect(
				303,
				withOrigin(
					create === 'liste'
						? '/communication/listes/nouvelle'
						: '/communication/audiences/nouvelle',
					`/communication/${params.id}/public?${kept}`
				)
			);
		}
		const resolved = await setPublic(Number(params.id), ids('audience'), ids('list'));
		redirectWith(
			cookies,
			`/communication/${params.id}/destinataires`,
			`${resolved.addresses.length} adresses retenues${resolved.withoutAddress ? `, ${resolved.withoutAddress} personnes sans adresse` : ''}. Vérifiez-les maintenant.`
		);
	})
};
