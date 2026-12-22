import { db } from '#lib/server/db';
import { listPastYears } from '#lib/server/services/past-accounts';
import { openingPosted } from '#lib/server/services/opening';
import { startSteps } from '#lib/domain/start';

export const load = async () => {
	const [opened, years, equipment, lastBank] = await Promise.all([
		openingPosted(),
		listPastYears(),
		db().equipment.count(),
		db().bankTransaction.findFirst({ orderBy: { date: 'desc' }, select: { date: true } })
	]);
	return {
		steps: startSteps({ openingPosted: opened, pastYears: years.length, equipment }),
		lastBankDate: lastBank?.date ?? null
	};
};
