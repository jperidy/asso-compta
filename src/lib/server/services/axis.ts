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
