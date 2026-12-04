import { isLineState } from '#lib/domain/bank';
import { action } from '#lib/server/forms';
import * as bank from '#lib/server/services/bank';

export const load = async ({ url }) => {
	const accountId = Number(url.searchParams.get('compte')) || undefined;
	const requested = url.searchParams.get('etat') ?? '';
	const state = isLineState(requested) ? requested : undefined;
	const search = url.searchParams.get('texte')?.trim() ?? '';
	const [overview, lines, obvious, proposals] = await Promise.all([
		bank.overview(),
		bank.listTransactions({ accountId, state, search }),
		bank.obvious(),
		bank.ruleProposals()
	]);
	return {
		accounts: overview.accounts,
		accountId,
		state,
		search,
		lines,
		obviousCount: obvious.length,
		proposals: Object.fromEntries(proposals.map((p) => [p.id, p.rule.pattern]))
	};
};

export const actions = {
	reconcile: action(async () => {
		const count = await bank.reconcileObvious();
		return { done: `${count} opération(s) rapprochée(s).` };
	}),
	rules: action(async () => {
		const count = await bank.applyRules();
		return { done: `${count} opération(s) classée(s) par les règles.` };
	})
};
