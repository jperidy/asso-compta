import { landingReport } from '#lib/server/services/landing';

export const load = async ({ url }) =>
	landingReport(Number(url.searchParams.get('annee')) || undefined);
