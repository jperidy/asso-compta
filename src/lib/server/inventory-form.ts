import { z } from 'zod';
import type { EquipmentInput, LineInput } from './services/inventory';
import {
	hundredths,
	optionalCount,
	optionalDate,
	optionalId,
	parse,
	required,
	text
} from './forms';

const day = optionalDate.transform((value) => value ?? '');
const label = z.string().trim().max(190).default('');

const classKey = z
	.string()
	.regex(/^([cf]\d{1,9})?$/, 'Choisissez dans la liste.')
	.default('');

export function readEquipment(data: FormData): EquipmentInput {
	const { quantity, classement, ...input } = parse(
		{
			name: z.string().trim().max(450).default(''),
			classement: classKey,
			quantity: optionalCount,
			state: z.enum(['IN_SERVICE', 'OUT_OF_SERVICE', 'DISPOSED']).default('IN_SERVICE'),
			kind: label,
			serialNumber: label,
			location: label,
			acquisitionDate: day,
			dueDate: day,
			notes: text
		},
		data
	);
	const id = Number(classement.slice(1)) || null;
	return {
		...input,
		categoryId: classement.startsWith('c') ? id : null,
		fleetId: classement.startsWith('f') ? id : null,
		quantity: quantity ?? 1
	};
}

const valueShape = {
	years: optionalCount,
	accountCode: label,
	otherAccount: label,
	investmentItemId: optionalId
};

/** The invoice carried by the form, unless the user asked to remove it */
export function readLink(data: FormData) {
	const { purchaseId, transactionId, unlink } = parse(
		{ purchaseId: optionalId, transactionId: optionalId, unlink: text },
		data
	);
	if (unlink) return { purchaseId: null, transactionId: null };
	return { purchaseId, transactionId: purchaseId ? null : transactionId };
}

export function readLine(data: FormData): LineInput {
	const { years, amount, date, otherAccount, ...input } = parse(
		{
			...valueShape,
			label: required,
			family: label,
			date: day,
			amount: hundredths,
			notes: text
		},
		data
	);
	return {
		...input,
		...readLink(data),
		accountCode: otherAccount || input.accountCode,
		date,
		amountCents: amount,
		years: years ?? 0
	};
}

/** The value entered along with new records; none when no amount is given */
export function readInitialValue(data: FormData, equipment: EquipmentInput): LineInput | undefined {
	if (!String(data.get('amount') ?? '').trim()) return undefined;
	const { years, amount, otherAccount, ...input } = parse(
		{ ...valueShape, amount: hundredths },
		data
	);
	return {
		...input,
		...readLink(data),
		accountCode: otherAccount || input.accountCode,
		label: equipment.name,
		family: '',
		date: equipment.acquisitionDate,
		amountCents: amount,
		years: years ?? 0,
		notes: ''
	};
}

const placeKey = z
	.string()
	.regex(/^([cfa]\d{1,9})?$/, 'Choisissez dans la liste.')
	.default('');

/** Where an ensemble is filed, from the single field which names a family, a park or an ensemble */
export function readPlace(data: FormData) {
	const { place } = parse({ place: placeKey }, data);
	const id = Number(place.slice(1)) || null;
	return {
		parentId: place.startsWith('a') ? id : null,
		categoryId: place.startsWith('c') ? id : null,
		fleetId: place.startsWith('f') ? id : null
	};
}

export const placeOf = (assembly: {
	parentId: number | null;
	categoryId: number | null;
	fleetId: number | null;
}) =>
	assembly.parentId
		? `a${assembly.parentId}`
		: assembly.fleetId
			? `f${assembly.fleetId}`
			: assembly.categoryId
				? `c${assembly.categoryId}`
				: '';
