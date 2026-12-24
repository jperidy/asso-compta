import { z } from 'zod';
import { redirectWith } from '#lib/server/flash';
import { action, checkbox, parse, text } from '#lib/server/forms';
import { reminderToken } from '#lib/server/services/push';
import {
	communicationSettings,
	saveCommunicationSettings
} from '#lib/server/services/mail-settings';

export const load = async ({ url }) => ({
	settings: await communicationSettings(),
	address: `${url.origin}/rappels/courriels`,
	token: await reminderToken(),
	local: Boolean(process.env.MAIL_SINK)
});

const int = z.coerce.number();

export const actions = {
	default: action(async (data, { cookies }) => {
		const input = parse(
			{
				mailBrandColor: text,
				mailAccentColor: text,
				mailSignature: text,
				mailFooter: text,
				mailReplyTo: text,
				mailSiteUrl: text,
				mailTestRequired: checkbox,
				mailBatchSeconds: int,
				mailDelayMs: int,
				mailMaxPerHour: int,
				mailMaxPerDay: int,
				mailBreakerPercent: int,
				mailPasswordAbove: int,
				mailFillerWords: text
			},
			data
		);
		await saveCommunicationSettings(input);
		redirectWith(cookies, '/reglages/communication', 'Réglages de communication enregistrés.');
	})
};
