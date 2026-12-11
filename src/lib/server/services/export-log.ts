import { db } from '../db';
import { recordActivity } from './activity';

export const recordExport = (yearId: number, format: string) =>
	db().$transaction((tx) =>
		recordActivity(tx, {
			action: 'EXPORT',
			entityType: 'FISCAL_YEAR',
			entityId: yearId,
			detail: format
		})
	);

/** When the year was last sent out, and how many entries were booked since */
export async function exportFreshness(yearId: number) {
	const last = await db().activityLog.findFirst({
		where: { action: 'EXPORT', entityType: 'FISCAL_YEAR', entityId: yearId },
		orderBy: { id: 'desc' }
	});
	if (!last) return null;
	const since = await db().journalEntry.count({
		where: { fiscalYearId: yearId, createdAt: { gt: last.at } }
	});
	return { at: last.at, by: last.userName, entriesSince: since };
}
