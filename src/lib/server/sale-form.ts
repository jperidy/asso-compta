import { parseHundredths } from '#lib/domain/money';
import { axisChoices } from './services/axis';
import { BusinessError } from './errors';
import {
	date,
	id,
	optionalCount,
	optionalDate,
	optionalHundredths,
	optionalId,
	parse,
	required,
	text
} from './forms';
import { organizationView } from './organization';
import { resolveContact } from './purchase-form';
import type { SaleDetails, SaleInput, SaleLineInput } from './services/sales';
import { listCategories, listContacts } from './services/directory';

/** Blank rows are dropped, so each line remembers the row it came from */
export function readLineRows(data: FormData): (SaleLineInput & { row: number })[] {
	const column = (name: string) => data.getAll(name).map(String);
	const [designations, quantities, units, prices, axes] = [
		column('designation'),
		column('quantity'),
		column('unit'),
		column('unitPrice'),
		column('lineAxis')
	];
	return designations.flatMap((designation, index) => {
		const quantity = quantities[index]?.trim() ?? '';
		const price = prices[index]?.trim() ?? '';
		if (!designation.trim() && !quantity && !price) return [];
		const quantityHundredths = parseHundredths(quantity);
		const unitPriceCents = parseHundredths(price);
		if (
			!designation.trim() ||
			quantityHundredths === null ||
			quantityHundredths < 0 ||
			unitPriceCents === null
		) {
			throw new BusinessError(
				`Ligne ${index + 1} : remplissez la désignation, la quantité et le prix.`
			);
		}
		return [
			{
				row: index,
				designation: designation.trim(),
				quantityHundredths,
				unit: units[index] ?? '',
				unitPriceCents,
				axisValueId: Number(axes[index]) || null
			}
		];
	});
}

export const withoutRow = (line: SaleLineInput): SaleLineInput => ({
	designation: line.designation,
	quantityHundredths: line.quantityHundredths,
	unit: line.unit,
	unitPriceCents: line.unitPriceCents,
	axisValueId: line.axisValueId
});

export const readLines = (data: FormData): SaleLineInput[] => readLineRows(data).map(withoutRow);

const detailShape = {
	contactId: optionalId,
	newContact: text,
	categoryId: id,
	subject: required,
	issueDate: date,
	dueDate: optionalDate,
	activityStart: optionalDate,
	activityEnd: optionalDate,
	location: text,
	participants: optionalCount,
	minParticipants: optionalCount,
	notes: text
};

export async function readSaleDetails(data: FormData): Promise<SaleDetails> {
	const { newContact, contactId, ...input } = parse(detailShape, data);
	const client = await resolveContact(contactId, newContact, 'CLIENT', data);
	if (!client) throw new BusinessError('Choisissez ou créez le client.');
	return {
		...input,
		activityStart: input.activityStart ?? '',
		activityEnd: input.activityEnd ?? '',
		contactId: client
	};
}

export async function readSale(data: FormData): Promise<SaleInput> {
	const { discount, axisValueId } = parse(
		{ discount: optionalHundredths, axisValueId: optionalId },
		data
	);
	return {
		...(await readSaleDetails(data)),
		discountBasisPoints: discount,
		axisValueId,
		lines: readLines(data)
	};
}

/** `current`: the client already on the record stays offered, whatever became of its tags */
export async function saleOptions(current?: number | null) {
	const [contacts, categories, issuer, axis] = await Promise.all([
		listContacts(),
		listCategories('INCOME'),
		organizationView(),
		axisChoices()
	]);
	return {
		axis,
		contacts: contacts.filter((c) => c.id === current || (c.kind !== 'SUPPLIER' && c.active)),
		categories,
		issuer
	};
}
