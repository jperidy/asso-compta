import { error } from '@sveltejs/kit';
import { isProductRole } from '#lib/domain/landing';
import { parseHundredths } from '#lib/domain/money';
import { BusinessError } from '#lib/server/errors';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom } from '#lib/server/forms';
import { landingReport, saveRemaining } from '#lib/server/services/landing';

const noteLimit = 1000;

async function lineOf(url: URL) {
	const report = await landingReport(Number(url.searchParams.get('annee')) || undefined);
	const row = report.rows.find((r) => r.key === url.searchParams.get('poste'));
	if (!report.current || !row) error(404, 'Poste introuvable');
	return { year: report.year, asOf: report.asOf, row };
}

export const load = async ({ url }) => {
	const { year, asOf, row } = await lineOf(url);
	const { explanation, ...line } = row;
	const operation = (flow: {
		date: string;
		label: string;
		accountCode: string;
		amountCents: number;
	}) => ({
		date: flow.date,
		label: flow.label,
		accountCode: flow.accountCode,
		amountCents: flow.amountCents
	});
	return {
		year,
		asOf,
		row: line,
		explanation: {
			basis: explanation.basis,
			expectedCents: explanation.expectedCents,
			aheadKept: explanation.aheadKept,
			proposedCents: explanation.proposedCents,
			shares: explanation.shares.map((share) => ({
				...operation(share.flow),
				year: share.year,
				shareCents: Math.round(share.cents)
			})),
			ahead: explanation.ahead.map(operation)
		}
	};
};

export const actions = {
	default: action(async (data, { cookies, url }) => {
		const { year, row } = await lineOf(url);
		let cents: number | null = null;
		let note = '';
		if (!data.has('proposed')) {
			const raw = String(data.get('amount') ?? '').trim();
			const typed = parseHundredths(raw);
			if (typed === null) throw new BusinessError(`Montant illisible : ${raw || 'vide'}.`);
			// Charges are shown positive and stored negative
			cents = typed * (isProductRole(row.role) ? 1 : -1) || 0;
			note = String(data.get('note') ?? '').trim();
			if (note.length > noteLimit) {
				throw new BusinessError(`Le motif est trop long : ${noteLimit} caractères au plus.`);
			}
		}
		await saveRemaining(year, row.key, cents, note);
		redirectWith(
			cookies,
			cameFrom(data, `/budget?annee=${year}`),
			cents === null ? 'Calcul proposé rétabli.' : 'Reste prévu corrigé.'
		);
	})
};
