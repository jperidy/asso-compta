import { z } from 'zod';
import { BusinessError } from '#lib/server/errors';
import { redirectWith } from '#lib/server/flash';
import { action, parse, text } from '#lib/server/forms';
import { holdAddress, holdReasons } from '#lib/server/services/mail-address';
import {
	getCampaign,
	listRecipients,
	markAddressesReviewed,
	recalculate,
	recipientCounts,
	removeRecipients,
	restoreRecipients,
	type RecipientFilter
} from '#lib/server/services/mail-campaign';
import { db } from '#lib/server/db';

const filters: RecipientFilter[] = ['all', 'held', 'unproven', 'removed', 'added', 'skipped'];

export const load = async ({ params, url }) => {
	const id = Number(params.id);
	const campaign = await getCampaign(id);
	const wanted = url.searchParams.get('filtre') ?? '';
	const filter = filters.find((f) => f === wanted) ?? 'all';
	const q = url.searchParams.get('q') ?? '';
	const rows = await listRecipients(id, filter, q);
	return {
		id,
		subject: campaign.subject,
		draft: campaign.state === 'DRAFT',
		reviewed: campaign.addressesReviewedAt?.toISOString() ?? null,
		filter,
		q,
		counts: await recipientCounts(id),
		reasons: holdReasons,
		rows: rows.map((r) => ({
			id: r.id,
			addressId: r.addressId,
			email: r.address.email,
			people: r.peopleList.map((p) => p.name),
			origin: r.origin,
			removed: r.removed,
			state: r.state,
			reason: r.reason,
			blocked: r.blocked,
			quality: r.address.quality,
			qualityReason: r.address.qualityReason,
			held: Boolean(r.address.heldAt),
			unsubscribed: r.address.status === 'UNSUBSCRIBED',
			error: r.address.status === 'BOUNCED' || r.address.status === 'COMPLAINED',
			confirmed: Boolean(r.address.confirmedAt)
		}))
	};
};

const ids = (data: FormData) => {
	const chosen = data.getAll('row').map(Number).filter(Number.isInteger);
	if (!chosen.length) throw new BusinessError('Cochez au moins une adresse.');
	return chosen;
};

export const actions = {
	remove: action(async (data, { cookies, params }) => {
		await removeRecipients(Number(params.id), ids(data));
		redirectWith(
			cookies,
			`/communication/${params.id}/destinataires`,
			'Retiré de ce message (les listes et audiences ne changent pas).'
		);
	}),
	restore: action(async (data, { cookies, params }) => {
		await restoreRecipients(Number(params.id), ids(data));
		redirectWith(cookies, `/communication/${params.id}/destinataires`, 'Remis dans ce message.');
	}),
	hold: action(async (data, { cookies, params }) => {
		const input = parse({ reason: z.string().min(1, 'Choisissez un motif.'), note: text }, data);
		const rows = await db().mailRecipient.findMany({
			where: { id: { in: ids(data) }, campaignId: Number(params.id) },
			include: { address: true }
		});
		for (const row of rows) await holdAddress(row.address.email, input.reason, input.note);
		await recalculate(Number(params.id));
		redirectWith(
			cookies,
			`/communication/${params.id}/destinataires`,
			`${rows.length} adresse(s) mise(s) de côté : elles ne reçoivent plus rien.`
		);
	}),
	recalculate: action(async (_d, { cookies, params }) => {
		await recalculate(Number(params.id));
		redirectWith(
			cookies,
			`/communication/${params.id}/destinataires`,
			'Public recalculé : vos retraits et ajouts sont conservés.'
		);
	}),
	review: action(async (_d, { cookies, params }) => {
		await markAddressesReviewed(Number(params.id));
		redirectWith(cookies, `/communication/${params.id}`, 'Adresses vérifiées.');
	})
};
