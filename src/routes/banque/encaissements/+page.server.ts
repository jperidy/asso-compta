import { z } from 'zod';
import { modeTotals, setAside } from '#lib/domain/collection-checks';
import { today } from '#lib/domain/dates';
import { BusinessError } from '#lib/server/errors';
import { action, id, parse } from '#lib/server/forms';
import { collectionChecks } from '#lib/server/services/collection-checks';
import { linkAutomatically, linkChosen, proposals } from '#lib/server/services/payment-matching';

export const load = async ({ url }) => {
	const [all, checks] = await Promise.all([proposals(), collectionChecks()]);
	const years = [
		...new Set([
			today().slice(0, 4),
			...all.unmatched.map((line) => line.date.slice(0, 4)),
			...checks.gaps.map((gap) => gap.month.slice(0, 4))
		])
	].sort((a, b) => b.localeCompare(a));
	const requested = url.searchParams.get('annee') ?? '';
	const year = years.includes(requested) ? requested : years[0]!;
	const { facts, ...rest } = checks;
	return {
		year,
		years,
		proposals: { ...all, unmatched: all.unmatched.filter((line) => line.date.startsWith(year)) },
		unmatchedTotal: all.unmatched.length,
		checks: {
			...rest,
			gaps: checks.gaps.filter((gap) => gap.month.startsWith(year)),
			totals: modeTotals(facts, year),
			ignoredRemittances: setAside(checks.ignoredRemittances, year),
			batchPayments: setAside(checks.batchPayments, year)
		}
	};
};

export const actions = {
	auto: action(async () => {
		const count = await linkAutomatically();
		return { done: `${count} opérations rapprochées de leurs encaissements.` };
	}),
	choose: action(async (data) => {
		const { line, option } = parse({ line: id, option: z.string().min(1) }, data);
		const paymentIds = option.split(',').map(Number);
		if (paymentIds.some((paymentId) => !Number.isInteger(paymentId))) {
			throw new BusinessError('Choix invalide.');
		}
		await linkChosen(line, paymentIds);
		return { done: 'Opération rapprochée.' };
	})
};
