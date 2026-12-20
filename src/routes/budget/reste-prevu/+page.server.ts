import { error } from '@sveltejs/kit';
import { isProductRole } from '#lib/domain/landing';
import { landingReport } from '#lib/server/services/landing';

export const load = async ({ url }) => {
	const { year, asOf, current, rows } = await landingReport(
		Number(url.searchParams.get('annee')) || undefined
	);
	if (!rows.length) error(404, 'Aucun poste à suivre.');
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
