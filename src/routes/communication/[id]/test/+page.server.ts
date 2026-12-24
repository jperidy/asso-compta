import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { BusinessError } from '#lib/server/errors';
import {
	MAX_TEST_ADDRESSES,
	getCampaign,
	lastTestResults,
	removeTestAddress,
	saveTestAddress,
	sendTest,
	testAddressesOf,
	testStatus
} from '#lib/server/services/mail-campaign';
import { z } from 'zod';

export const load = async ({ params, locals }) => {
	const campaign = await getCampaign(Number(params.id));
	return {
		id: campaign.id,
		subject: campaign.subject,
		draft: campaign.state === 'DRAFT',
		own: locals.user!.email,
		saved: (await testAddressesOf(locals.user!.id)).map((a) => ({
			id: a.id,
			email: a.email,
			label: a.label
		})),
		status: await testStatus(campaign),
		results: (await lastTestResults(campaign.id)).map((r) => ({
			id: r.id,
			email: r.email,
			ok: r.ok,
			error: r.error,
			at: r.sentAt.toISOString()
		})),
		max: MAX_TEST_ADDRESSES
	};
};

export const actions = {
	send: action(async (data, { params, locals, cookies }) => {
		const chosen = data.getAll('to').map(String);
		const other = String(data.get('other') ?? '')
			.split(/[,;\s]+/)
			.filter(Boolean);
		const results = await sendTest(Number(params.id), locals.user!.id, [...chosen, ...other]);
		if (data.get('remember') === 'on') {
			for (const email of other) await saveTestAddress(locals.user!.id, email, '');
		}
		const failed = results.filter((r) => !r.ok);
		redirectWith(
			cookies,
			`/communication/${params.id}/test`,
			failed.length
				? `Test envoyé, sauf à ${failed.map((f) => f.email).join(', ')}.`
				: `Test envoyé à ${results.length} adresse${results.length > 1 ? 's' : ''}.`
		);
	}),
	forget: action(async (data, { locals, cookies, params }) => {
		const id = Number(z.string().parse(data.get('id')));
		if (!Number.isInteger(id)) throw new BusinessError('Adresse inconnue.');
		await removeTestAddress(locals.user!.id, id);
		redirectWith(
			cookies,
			`/communication/${params.id}/test`,
			'Adresse d’essai retirée de votre liste.'
		);
	})
};
