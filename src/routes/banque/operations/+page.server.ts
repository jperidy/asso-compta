import { hintFor, isLineState, type Hint } from '#lib/domain/bank';
import { paginate } from '#lib/domain/pages';
import { action } from '#lib/server/forms';
import { rememberList } from '#lib/server/operations-list';
import * as bank from '#lib/server/services/bank';
import { proposals as paymentProposals } from '#lib/server/services/payment-matching';

export const load = async ({ url, cookies }) => {
	rememberList(cookies, url.search);
	const accountId = Number(url.searchParams.get('compte')) || undefined;
	const requested = url.searchParams.get('etat') ?? '';
	const state = isLineState(requested) ? requested : undefined;
	const search = url.searchParams.get('texte') ?? '';
	const year = Number(url.searchParams.get('annee')) || undefined;
	const threshold = Number(url.searchParams.get('seuil')) || undefined;
	const [overview, lines, obvious, proposals, waiting, candidates, years, payments] =
		await Promise.all([
			bank.overview(),
			bank.listTransactions({ accountId, state, search, year }),
			bank.obvious(threshold),
			bank.ruleProposals(),
			bank.listTransactions({ state: 'a-traiter' }),
			bank.candidates(),
			bank.bankYears(),
			paymentProposals()
		]);
	const pages = paginate(lines, Number(url.searchParams.get('page')));
	const line = new Map(waiting.map((l) => [l.id, l]));
	const preview = (id: number, target: string) => {
		const { date, label, amountCents } = line.get(id)!;
		return { id, date, label, amountCents, target };
	};
	const hints: Record<number, Hint> = {};
	for (const l of [...waiting, ...pages.items]) {
		if (l.account.accountCode !== '512' || l.ignored || l.matches.length) continue;
		const hint = hintFor(l, candidates);
		if (hint) hints[l.id] = hint;
	}
	const evident = new Set(obvious.map((m) => m.lineId));
	const toCheck = waiting
		.filter((l) => hints[l.id] && !evident.has(l.id))
		.map((l) => ({ id: l.id, date: l.date, label: l.label, amountCents: l.amountCents }));
	const names = new Map(candidates.map((c) => [c.key, c.name]));
	return {
		accounts: overview.accounts,
		accountId,
		state,
		search,
		year,
		years,
		threshold,
		pages,
		obvious: obvious.map((m) => preview(m.lineId, names.get(m.key)!)),
		hints,
		toCheck,
		paymentsToLink: payments.planned.length,
		paymentsToChoose: payments.ambiguous.length,
		ruled: proposals.map((p) => preview(p.id, `Règle « ${p.rule.pattern} »`)),
		proposals: Object.fromEntries(proposals.map((p) => [p.id, p.rule.pattern]))
	};
};

export const actions = {
	reconcile: action(async (_, { url }) => {
		const count = await bank.reconcileObvious(Number(url.searchParams.get('seuil')) || undefined);
		return { done: `${count} opération(s) rapprochée(s).` };
	}),
	rules: action(async () => {
		const count = await bank.applyRules();
		return { done: `${count} opération(s) classée(s) par les règles.` };
	})
};
