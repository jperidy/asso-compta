import { error } from '@sveltejs/kit';
import { isProductRole } from '#lib/domain/landing';
import { parseHundredths } from '#lib/domain/money';
import { BusinessError } from '#lib/server/errors';
import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { landingReport, saveRemaining } from '#lib/server/services/landing';

async function lineOf(url: URL) {
	const report = await landingReport(Number(url.searchParams.get('annee')) || undefined);
	const row = report.rows.find((r) => r.key === url.searchParams.get('poste'));
	if (!report.current || !row) error(404, 'Poste introuvable');
	return { year: report.year, asOf: report.asOf, row };
}

export const load = async ({ url }) => lineOf(url);

export const actions = {
	default: action(async (data, { cookies, url }) => {
		const { year, row } = await lineOf(url);
		let cents: number | null = null;
		if (!data.has('proposed')) {
			const raw = String(data.get('amount') ?? '').trim();
			const typed = parseHundredths(raw);
			if (typed === null) throw new BusinessError(`Montant illisible : ${raw || 'vide'}.`);
			// Charges are shown positive and stored negative
			cents = typed * (isProductRole(row.role) ? 1 : -1) || 0;
		}
		await saveRemaining(year, row.key, cents);
		redirectWith(
			cookies,
			`/budget?annee=${year}`,
			cents === null ? 'Calcul proposé rétabli.' : 'Reste prévu corrigé.'
		);
	})
};
