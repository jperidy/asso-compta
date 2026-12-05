import { budgetReport } from '#lib/server/services/budget';

export const load = async ({ url }) =>
	budgetReport(
		Number(url.searchParams.get('annee')) || undefined,
		url.searchParams.get('base') === 'previous' ? 'previous' : 'smoothed'
	);
