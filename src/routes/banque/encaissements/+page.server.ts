import { z } from 'zod';
import { modeTotals, setAside } from '#lib/domain/collection-checks';
import { today } from '#lib/domain/dates';
import { BusinessError } from '#lib/server/errors';
import { clusterReasons, type ClusterReason } from '#lib/domain/payment-matching';
import { action, id, parse, text } from '#lib/server/forms';
import { collectionChecks } from '#lib/server/services/collection-checks';
import {
	bookedTwiceList,
	holdVouchers,
	linkAutomatically,
	linkChosen,
	linkCluster,
	linkNearMiss,
	proposals,
	replaceBookedByLink,
	vouchersToHold
} from '#lib/server/services/payment-matching';
import { formatEuros } from '#lib/domain/money';

export const load = async ({ url }) => {
	const [all, checks, booked, vouchers] = await Promise.all([
		proposals(),
		collectionChecks(),
		bookedTwiceList(),
		vouchersToHold()
	]);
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
		booked,
		vouchers,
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

/** Refused like a field of the form, so that the message stands under it */
const fieldError = (path: string, message: string): never => {
	throw new z.ZodError([{ code: 'custom', path: [path], message, input: undefined }]);
};

export const actions = {
	hold: action(async (data) => {
		const paymentIds = data
			.getAll('voucher')
			.map(Number)
			.filter((value) => value > 0);
		const { count, totalCents } = await holdVouchers(paymentIds);
		return {
			done:
				count === 1
					? `1 chèque-vacances (${formatEuros(totalCents)}) passé en attente de remboursement de l’ANCV.`
					: `${count} chèques-vacances (${formatEuros(totalCents)}) passés en attente de remboursement de l’ANCV.`
		};
	}),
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
	}),
	cluster: action(async (data) => {
		const lines = data.getAll('line').map((value) => id.parse(value));
		const payments = data.getAll('payment').map((value) => z.coerce.number().int().parse(value));
		if (lines.length < 2 || !payments.length) throw new BusinessError('Regroupement invalide.');
		const { reason, note } = parse(
			{
				reason: z.enum(Object.keys(clusterReasons) as [ClusterReason, ...ClusterReason[]], {
					error: 'Choisissez la raison du regroupement.'
				}),
				note: text
			},
			data
		);
		if (reason === 'OTHER' && !note) fieldError('note', 'Précisez la raison du regroupement.');
		await linkCluster(lines, payments, reason, note);
		return {
			done: `${lines.length} remises rapprochées ensemble de ${payments.length} paiements.`
		};
	}),
	near: action(async (data) => {
		const { line, option, note } = parse(
			{
				line: id,
				option: z.string().min(1, 'Choisissez un groupe de paiements.'),
				note: z.string().trim().min(1, 'Indiquez d’où vient l’écart.').max(500)
			},
			data
		);
		const paymentIds = option.split(',').map(Number);
		if (paymentIds.some((paymentId) => !Number.isInteger(paymentId))) {
			throw new BusinessError('Choix invalide.');
		}
		await linkNearMiss(line, paymentIds, note);
		return { done: 'Remise rapprochée, écart comptabilisé à part.' };
	}),
	replace: action(async (data) => {
		const { line, payment } = parse({ line: id, payment: id }, data);
		await replaceBookedByLink(line, payment);
		return { done: 'Écriture de la banque annulée, virement rapproché du paiement.' };
	})
};
