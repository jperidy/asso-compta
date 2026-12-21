import { buildGraph } from '#lib/domain/inventory-graph';
import { today } from '#lib/domain/dates';
import { db } from './db';
import { classification, listEquipment } from './services/inventory';

/** The inventory as the nodes of the graph page */
export async function loadGraph(now = today()) {
	const [items, categories, organization] = await Promise.all([
		listEquipment(now),
		classification(),
		db().organization.findUnique({ where: { id: 1 } })
	]);
	return buildGraph(
		{
			rootName: organization?.name || 'Mon établissement',
			categories,
			items: items.map((item) => ({
				id: item.id,
				name: item.name,
				categoryId: item.categoryId,
				fleetId: item.fleetId,
				parentId: item.parentId,
				state: item.state,
				attention:
					item.due === 'late' || item.todo.late
						? 'late'
						: item.due === 'soon' || item.todo.soon
							? 'soon'
							: null,
				dueDate: item.dueDate,
				valueCents: item.valueCents,
				netCents: item.netCents
			}))
		},
		{ keepLeft: true }
	);
}
