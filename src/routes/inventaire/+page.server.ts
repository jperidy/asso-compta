import { today } from '#lib/domain/dates';
import { overview, summary } from '#lib/server/inventory-groups';
import {
	incompleteEquipment,
	listEquipment,
	pendingPurchases,
	upcomingOperations
} from '#lib/server/services/inventory';

export const load = async () => {
	const now = today();
	const [items, operations] = await Promise.all([listEquipment(now), upcomingOperations(now)]);
	return {
		today: now,
		total: items.length,
		operations,
		whole: summary(items, operations, now),
		rows: await overview(items, operations, now),
		pending: await pendingPurchases(),
		incomplete: (await incompleteEquipment()).length
	};
};
