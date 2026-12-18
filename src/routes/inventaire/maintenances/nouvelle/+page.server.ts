import { z } from 'zod';
import { today } from '#lib/domain/dates';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, date, parse, required, text } from '#lib/server/forms';
import { inGroup } from '#lib/server/inventory-groups';
import {
	closeReport,
	formChoices,
	getReport,
	listEquipment,
	planMaintenance
} from '#lib/server/services/inventory';

export const load = async ({ url }) => {
	const record = Number(url.searchParams.get('fiche')) || null;
	const group = url.searchParams.get('groupe');
	const [{ equipment }, items] = await Promise.all([formChoices(), listEquipment()]);
	const report = await getReport(Number(url.searchParams.get('signalement')));
	const present = new Set(items.filter((item) => item.state !== 'DISPOSED').map((item) => item.id));
	// The parts of a fleet are not ticked with it: the operation is usually on the object
	const selected = record
		? [record]
		: group
			? items.filter((item) => !item.parentId && inGroup(group)(item)).map((item) => item.id)
			: [];
	return {
		equipment: equipment.filter((item) => present.has(item.id)),
		selected: report ? [report.equipmentId] : selected.filter((id) => present.has(id)),
		today: today(),
		report: report?.id ?? null,
		label: report?.description.slice(0, 450) ?? ''
	};
};

export const actions = {
	default: action(async (data, { cookies }) => {
		const input = parse(
			{
				date,
				kind: z.enum(['REPAIR', 'MAINTENANCE', 'CHECK', 'OTHER']),
				label: required,
				notes: text
			},
			data
		);
		const count = await planMaintenance(input, data.getAll('equipment').map(Number));
		const report = Number(data.get('report'));
		if (report) await closeReport(report, 'HANDLED');
		redirectWith(
			cookies,
			cameFrom(data, '/inventaire/maintenances'),
			count > 1 ? `Maintenance planifiée sur ${count} matériels.` : 'Maintenance planifiée.'
		);
	})
};
