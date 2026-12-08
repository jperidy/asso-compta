import { assetSchedule, bookedDepreciation, fiscalStart } from '#lib/server/services/inventory';

export const load = async ({ url }) => {
	const current = await fiscalStart();
	const year = Number(url.searchParams.get('annee')) || current;
	const schedule = await assetSchedule(year);
	return {
		year,
		years: Array.from({ length: 7 }, (_, index) => current + 1 - index),
		booked: await bookedDepreciation(year),
		...schedule
	};
};
