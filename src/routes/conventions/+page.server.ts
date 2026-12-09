import { agreementState, settledCents } from '#lib/domain/agreements';
import { today } from '#lib/domain/dates';
import { matchesText } from '#lib/domain/search';
import { listAgreements } from '#lib/server/services/agreements';

export const load = async ({ url }) => {
	const search = url.searchParams.get('q') ?? '';
	const kind = url.searchParams.get('type') ?? '';
	const state = url.searchParams.get('etat') ?? '';
	const now = today();
	const rows = (await listAgreements())
		.map(({ transactions, ...agreement }) => ({
			...agreement,
			state: agreementState(agreement, now),
			settledCents: settledCents(transactions),
			plannedCents: agreement.instalments.reduce((sum, i) => sum + i.amountCents, 0)
		}))
		.filter(
			(a) =>
				(!kind || a.kind === kind) &&
				(state === 'toutes' || (state ? a.state === state : a.state !== 'cancelled')) &&
				matchesText(search, a.title, a.reference, a.contact?.name)
		);
	return { rows, search, kind, state };
};
