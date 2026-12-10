import { z } from 'zod';
import { action, id, parse, text } from '#lib/server/forms';
import {
	addAxisValue,
	axisLabel,
	axisValues,
	setAxisLabel,
	setAxisValueActive
} from '#lib/server/services/axis';

export const load = async () => ({ label: await axisLabel(), values: await axisValues() });

export const actions = {
	label: action(async (data) => {
		await setAxisLabel(parse({ label: text }, data).label);
		return { done: 'Axe enregistré.' };
	}),
	add: action(async (data) => {
		await addAxisValue(parse({ name: text }, data).name);
		return { done: 'Valeur ajoutée.' };
	}),
	toggle: action(async (data) => {
		const { valueId, active } = parse({ valueId: id, active: z.enum(['yes', 'no']) }, data);
		await setAxisValueActive(valueId, active === 'yes');
		return { done: 'Valeur mise à jour.' };
	})
};
