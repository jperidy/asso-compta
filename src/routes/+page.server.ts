import { canSee } from '#lib/domain/permissions';
import { isEnabled } from '#lib/domain/modules';
import { disabledModules } from '#lib/server/organization';
import { actionCounters } from '#lib/server/services/actions';
import { dashboard } from '#lib/server/services/dashboard';

/** The home page is built from every file: what a person may not open is not sent to them either */
export const load = async ({ locals }) => {
	const data = await dashboard(undefined, locals.user);
	const access = locals.user?.access ?? '';
	const sees = (path: string) => canSee(access, path);
	const team =
		locals.user && sees('/actions') && isEnabled('/actions', await disabledModules())
			? await actionCounters(locals.user)
			: {};
	return {
		...data,
		myActions: team['/actions'] ?? 0,
		teamActions: team['/actions/pilotage'] ?? 0,
		spentCents: sees('/depenses') ? data.spentCents : 0,
		billedCents: sees('/ventes') ? data.billedCents : 0,
		toPay: sees('/depenses') ? data.toPay : [],
		toReview: sees('/depenses') ? data.toReview : [],
		missingFiles: sees('/depenses') ? data.missingFiles : [],
		toCollect: sees('/ventes') ? data.toCollect : [],
		externalOpen: sees('/ventes') ? data.externalOpen : [],
		drafts: sees('/ventes') ? data.drafts : [],
		quotes: sees('/ventes') ? data.quotes : [],
		cashToJustify: sees('/caisse') ? data.cashToJustify : [],
		cashPending: sees('/caisse') ? data.cashPending : [],
		cashLate: sees('/caisse') ? data.cashLate : 0,
		bankOpen: sees('/banque') ? data.bankOpen : 0,
		bankStale: sees('/banque') ? data.bankStale : null,
		operations: sees('/inventaire') ? data.operations : [],
		agreementReminders: sees('/conventions') ? data.agreementReminders : []
	};
};
