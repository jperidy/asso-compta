import { ZodError } from 'zod';
import { BusinessError } from '#lib/server/errors';
import {
	optionalDate,
	optionalHundredths,
	optionalId,
	parse,
	text,
	action,
	cameFrom
} from '#lib/server/forms';
import { redirectWith } from '#lib/server/flash';
import { activePurchase, purchaseOptions } from '#lib/server/purchase-page';
import { setPurchaseLines } from '#lib/server/services/purchases';
import type { SplitLine } from '#lib/domain/ventilation';

const spareRows = 2;

export const load = async ({ params, url }) => {
	const purchase = await activePurchase(params.id);
	const asked = Number(url.searchParams.get('lignes'));
	const rows = Math.max(purchase.lines.length + spareRows, Number.isInteger(asked) ? asked : 0);
	return { purchase, rows, ...(await purchaseOptions(purchase.contactId)) };
};

const rowShape = {
	label: text,
	amount: optionalHundredths,
	categoryId: optionalId,
	axisValueId: optionalId,
	serviceStart: optionalDate,
	serviceEnd: optionalDate
};

function readRow(data: FormData, index: number) {
	const row = new FormData();
	for (const key of Object.keys(rowShape)) row.set(key, String(data.get(`${key}_${index}`) ?? ''));
	try {
		return parse(rowShape, row);
	} catch (error) {
		if (error instanceof ZodError) {
			throw new BusinessError(`Ligne ${index + 1} : ${error.issues[0]?.message}`);
		}
		throw error;
	}
}

function readLines(data: FormData) {
	const lines: SplitLine[] = [];
	for (let index = 0; data.has(`label_${index}`); index += 1) {
		const row = readRow(data, index);
		if (!row.amount && !row.label) continue;
		if (!row.categoryId) throw new BusinessError(`Ligne ${index + 1} : choisissez une catégorie.`);
		lines.push({
			label: row.label,
			amountCents: row.amount,
			categoryId: row.categoryId,
			axisValueId: row.axisValueId,
			serviceStart: row.serviceStart ?? '',
			serviceEnd: row.serviceEnd ?? ''
		});
	}
	return lines;
}

export const actions = {
	default: action(async (data, { params, cookies }) => {
		await setPurchaseLines(Number(params.id), readLines(data));
		redirectWith(cookies, cameFrom(data, `/depenses/${params.id}`), 'Répartition enregistrée.');
	})
};
