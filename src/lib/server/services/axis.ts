import { lineTotal } from '#lib/domain/sales';
import { db } from '../db';
import { BusinessError } from '../errors';

export async function axisLabel() {
	const organization = await db().organization.findUnique({ where: { id: 1 } });
	return organization?.axisLabel ?? '';
}

export async function setAxisLabel(label: string) {
	await db().organization.update({ where: { id: 1 }, data: { axisLabel: label.trim() } });
}

export const axisValues = () =>
	db().axisValue.findMany({ orderBy: [{ position: 'asc' }, { id: 'asc' }] });

export async function addAxisValue(name: string) {
	const clean = name.trim();
	if (!clean) throw new BusinessError('Indiquez un nom.');
	if (await db().axisValue.findUnique({ where: { name: clean } })) {
		throw new BusinessError('Cette valeur existe déjà.');
	}
	const last = await db().axisValue.aggregate({ _max: { position: true } });
	await db().axisValue.create({ data: { name: clean, position: (last._max.position ?? 0) + 1 } });
}

export const setAxisValueActive = (id: number, active: boolean) =>
	db().axisValue.update({ where: { id }, data: { active } });

/** The axis as a form needs it: null when the association does not use one */
export async function axisChoices() {
	const label = await axisLabel();
	if (!label) return null;
	const values = (await axisValues()).filter((value) => value.active);
	return { label, values: values.map((value) => ({ id: value.id, name: value.name })) };
}

export interface AxisRow {
	name: string;
	expenseCents: number;
	revenueCents: number;
	resultCents: number;
}

/** What each value of the axis cost and brought in over a period; lines with no value are grouped apart */
export async function axisReport(from: string, to: string): Promise<AxisRow[]> {
	const [values, purchaseLines, saleLines] = await Promise.all([
		axisValues(),
		db().purchaseLine.findMany({
			where: { purchase: { cancelledAt: null, invoiceDate: { gte: from, lte: to } } }
		}),
		db().salesLine.findMany({
			where: {
				document: {
					kind: { in: ['INVOICE', 'CREDIT_NOTE'] },
					status: { not: 'DRAFT' },
					issueDate: { gte: from, lte: to }
				}
			},
			include: { document: { select: { kind: true, discountBasisPoints: true } } }
		})
	]);
	const totals = new Map<number | null, { expenseCents: number; revenueCents: number }>();
	const entry = (id: number | null) => {
		const found = totals.get(id) ?? { expenseCents: 0, revenueCents: 0 };
		totals.set(id, found);
		return found;
	};
	for (const line of purchaseLines) entry(line.axisValueId).expenseCents += line.amountCents;
	for (const line of saleLines) {
		const sign = line.document.kind === 'CREDIT_NOTE' ? -1 : 1;
		entry(line.axisValueId).revenueCents +=
			sign * Math.round((lineTotal(line) * (10000 - line.document.discountBasisPoints)) / 10000);
	}
	const names = new Map<number | null, string>([
		...values.map((value): [number, string] => [value.id, value.name]),
		[null, 'Sans axe']
	]);
	return [...totals]
		.map(([id, sums]) => ({
			name: names.get(id) ?? 'Valeur supprimée',
			...sums,
			resultCents: sums.revenueCents - sums.expenseCents
		}))
		.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}
