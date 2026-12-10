import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, date, optionalDate, parse } from '#lib/server/forms';
import { agreementOr404 } from '#lib/server/agreement-page';
import { settleAgreement, unsettleAgreement } from '#lib/server/services/agreements';
import { today } from '#lib/domain/dates';

export const load = async ({ params }) => ({
	agreement: await agreementOr404(params.id),
	today: today()
});

export const actions = {
	settle: action(async (data, { params, cookies }) => {
		const { settledDate, reportSentDate } = parse(
			{ settledDate: date, reportSentDate: optionalDate },
			data
		);
		await settleAgreement(Number(params.id), settledDate, reportSentDate ?? '');
		redirectWith(cookies, cameFrom(data, `/conventions/${params.id}`), 'Convention soldée.');
	}),
	reopen: action(async (data, { params, cookies }) => {
		await unsettleAgreement(Number(params.id));
		redirectWith(cookies, cameFrom(data, `/conventions/${params.id}`), 'Convention rouverte.');
	})
};
