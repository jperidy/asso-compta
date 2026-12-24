import { maskEmail } from '#lib/domain/mail-address';
import { BusinessError } from '#lib/server/errors';
import { action } from '#lib/server/forms';
import { organizationView } from '#lib/server/organization';
import {
	addressByKey,
	resubscribeByKey,
	unsubscribeByKey
} from '#lib/server/services/mail-address';

export const load = async ({ params }) => {
	const organization = await organizationView();
	const test = params.cle === 'test';
	const address = test ? null : await addressByKey(params.cle);
	return {
		organization: { name: organization.name },
		test,
		valid: test || Boolean(address),
		masked: address ? maskEmail(address.email) : '',
		unsubscribed: address?.status === 'UNSUBSCRIBED'
	};
};

export const actions = {
	unsubscribe: action(async (_data, { params }) => {
		if (params.cle === 'test')
			throw new BusinessError('Ceci est un test : personne n’a été désinscrit.');
		await unsubscribeByKey(params.cle);
		return { done: 'unsubscribed' };
	}),
	resubscribe: action(async (_data, { params }) => {
		await resubscribeByKey(params.cle);
		return { done: 'resubscribed' };
	})
};
