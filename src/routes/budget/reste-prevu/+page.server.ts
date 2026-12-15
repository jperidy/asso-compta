import { error } from '@sveltejs/kit';
import { isProductRole } from '#lib/domain/landing';
import { parseHundredths } from '#lib/domain/money';
import { BusinessError } from '#lib/server/errors';
import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { landingReport, saveRemaining } from '#lib/server/services/landing';

const reportOf = async (url: URL) => {
	const report = await landingReport(Number(url.searchParams.get('annee')) || undefined);
	if (!report.rows.length) error(404, 'Aucun poste à suivre.');
	return report;
};

export const load = async ({ url }) => {
	const { year, asOf, current, rows } = await reportOf(url);
	return {
		year,
		asOf,
		current,
		rows: rows.map((row) => ({
			key: row.key,
			name: row.name,
			product: isProductRole(row.role),
			actualCents: row.actualCents,
			proposedCents: row.proposedCents,
			remainingCents: row.remainingCents,
			corrected: row.corrected
		}))
	};
};

export const actions = {
	default: action(async (data, { cookies, url }) => {
		const { year, current, rows } = await reportOf(url);
		if (!current) throw new BusinessError('Seul l’exercice en cours se met à jour.');
		let changed = 0;
		for (const row of rows) {
			const raw = data.get(`reste-${row.key}`);
			if (raw === null) continue;
			const typed = parseHundredths(String(raw).trim());
			if (typed === null)
				throw new BusinessError(`Montant illisible pour ${row.name} : ${raw || 'vide'}.`);
			// Charges are shown positive and stored negative
			const cents = typed * (isProductRole(row.role) ? 1 : -1) || 0;
			if (cents === row.remainingCents) continue;
			await saveRemaining(year, row.key, cents);
			changed++;
		}
		redirectWith(
			cookies,
			`/budget/reste-prevu?annee=${year}`,
			changed
				? `Reste prévu mis à jour (${changed} poste${changed > 1 ? 's' : ''}).`
				: 'Rien n’a changé.'
		);
	})
};
