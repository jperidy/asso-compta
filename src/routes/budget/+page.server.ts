import { disabledModules } from '#lib/server/organization';
import { landingReport } from '#lib/server/services/landing';
import { outlook } from '#lib/server/services/loans';

export const load = async ({ url }) => {
	const report = await landingReport(Number(url.searchParams.get('annee')) || undefined);
	const debt = (await disabledModules()).includes('emprunts') ? null : await outlook();
	return { ...report, debt };
};
