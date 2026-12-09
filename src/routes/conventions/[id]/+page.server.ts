import { agreementState, reminders, settledCents } from '#lib/domain/agreements';
import { today } from '#lib/domain/dates';
import { action } from '#lib/server/forms';
import { attachRecognised } from '#lib/server/services/agreements';
import { agreementOr404 } from '#lib/server/agreement-page';

export const load = async ({ params }) => {
	const agreement = await agreementOr404(params.id);
	const now = today();
	const settled = settledCents(agreement.transactions);
	return {
		agreement,
		state: agreementState(agreement, now),
		settledCents: settled,
		plannedCents: agreement.instalments.reduce((sum, i) => sum + i.amountCents, 0),
		reminders: reminders(agreement, settled, now)
	};
};

export const actions = {
	recognise: action(async (_, { params }) => {
		const count = await attachRecognised(Number(params.id));
		return { done: `${count} opération(s) rattachée(s).` };
	})
};
