import { db, type Tx } from '../db';
import { currentActor } from '../actor';

export interface Activity {
	action: string;
	entityType?: string;
	entityId?: number;
	detail?: string;
}

export async function recordActivity(tx: Tx, activity: Activity) {
	const actor = currentActor();
	await tx.activityLog.create({
		data: {
			userId: actor?.id ?? null,
			userName: actor?.name ?? '',
			action: activity.action,
			entityType: activity.entityType ?? '',
			entityId: activity.entityId ?? null,
			detail: (activity.detail ?? '').slice(0, 1000)
		}
	});
}

export const activityOf = (entityType: string, entityId: number) =>
	db().activityLog.findMany({
		where: { entityType, entityId },
		orderBy: { id: 'desc' },
		take: 50
	});

export const recentActivity = (take = 200) =>
	db().activityLog.findMany({ orderBy: { id: 'desc' }, take });
