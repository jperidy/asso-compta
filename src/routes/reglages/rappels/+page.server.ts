import { reminderToken, pushPublicKey } from '#lib/server/services/push';

export const load = async ({ url }) => {
	await pushPublicKey();
	return { address: `${url.origin}/rappels/soir`, token: await reminderToken() };
};
