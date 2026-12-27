import { redirectWith } from '#lib/server/flash';
import { action, parse, text } from '#lib/server/forms';
import { addRecipient, getCampaign } from '#lib/server/services/mail-campaign';
import { db } from '#lib/server/db';
import { displayName } from '#lib/server/services/members';

export const load = async ({ params, url }) => {
	const campaign = await getCampaign(Number(params.id));
	const q = (url.searchParams.get('q') ?? '').trim();
	const found = q
		? await db().person.findMany({
				where: {
					active: true,
					OR: [
						{ lastName: { contains: q } },
						{ firstName: { contains: q } },
						{ organisationName: { contains: q } },
						{ email: { contains: q } }
					]
				},
				include: { payer: { select: { email: true } } },
				take: 20,
				orderBy: { lastName: 'asc' }
			})
		: [];
	return {
		id: campaign.id,
		subject: campaign.subject,
		q,
		found: found.map((p) => ({
			id: p.id,
			name: displayName(p),
			email: p.email || p.payer?.email || ''
		}))
	};
};

export const actions = {
	person: action(async (data, { cookies, params }) => {
		const { personId } = parse({ personId: text }, data);
		await addRecipient(Number(params.id), { personId: Number(personId) });
		redirectWith(
			cookies,
			`/communication/${params.id}/destinataires`,
			'Personne ajoutée à ce message (les listes et audiences ne changent pas).'
		);
	}),
	email: action(async (data, { cookies, params }) => {
		const input = parse({ email: text, name: text }, data);
		await addRecipient(Number(params.id), input);
		redirectWith(
			cookies,
			`/communication/${params.id}/destinataires`,
			'Adresse ajoutée à ce message.'
		);
	})
};
