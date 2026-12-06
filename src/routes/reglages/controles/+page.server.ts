import { action } from '#lib/server/forms';
import { isMailConfigured } from '#lib/server/services/mail';
import {
	integrityReport,
	maintainerEmail,
	sendIntegrityReport
} from '#lib/server/services/integrity';

export const load = async () => ({
	report: await integrityReport(),
	canSend: Boolean(maintainerEmail()) && (await isMailConfigured()),
	hasMaintainer: Boolean(maintainerEmail())
});

export const actions = {
	send: action(async (data) => {
		await sendIntegrityReport(String(data.get('note') ?? '').slice(0, 1000));
		return { done: 'Le rapport a été envoyé au mainteneur.' };
	})
};
