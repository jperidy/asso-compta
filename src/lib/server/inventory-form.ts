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

export function readEquipment(data: FormData): EquipmentInput {
	const { quantity, ...input } = parse(
		{
			name: required,
			family: label,
			quantity: optionalCount,
			state: z.enum(['IN_SERVICE', 'OUT_OF_SERVICE', 'DISPOSED']).default('IN_SERVICE'),
			serialNumber: label,
			location: label,
			acquisitionDate: day,
			dueDate: day,
			notes: text
		},
		data
	);
	return { ...input, quantity: quantity ?? 1 };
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
		family: equipment.family,
		date: equipment.acquisitionDate,
		amountCents: amount,
		years: years ?? 0,
		notes: ''
	};
}
