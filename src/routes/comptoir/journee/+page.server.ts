import { today } from '#lib/domain/dates';
import { daySummary } from '#lib/server/services/counter';

export const load = async ({ url }) => {
	const date = url.searchParams.get('date') || today();
	return { date, summary: await daySummary(date) };
};
