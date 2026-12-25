import { action } from '#lib/server/forms';
import { checkSendingDomains, sendingDomains } from '#lib/server/services/mail-domain';

export const load = async () => ({
	...(await sendingDomains()),
	local: Boolean(process.env.MAIL_SINK)
});

export const actions = {
	check: action(async () => ({
		reports: await checkSendingDomains(),
		checkedAt: new Date().toISOString()
	}))
};
