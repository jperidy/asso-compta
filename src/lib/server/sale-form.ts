import { parseHundredths } from '#lib/domain/money';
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
import type { SaleInput, SaleLineInput } from './services/sales';
import { listCategories, listContacts } from './services/directory';

export function readLines(data: FormData): SaleLineInput[] {
	const column = (name: string) => data.getAll(name).map(String);
	const [designations, quantities, units, prices] = [
		column('designation'),
		column('quantity'),
		column('unit'),
		column('unitPrice')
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
				designation: designation.trim(),
				quantityHundredths,
				unit: units[index] ?? '',
				unitPriceCents
			}
		];
	});
}

export async function readSale(data: FormData): Promise<SaleInput> {
	const { newContact, contactId, discount, ...input } = parse(
		{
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
			discount: optionalHundredths,
			notes: text
		},
		data
	);
	const client = await resolveContact(contactId, newContact, 'CLIENT', data);
	if (!client) throw new BusinessError('Choisissez ou créez le client.');
	return {
		...input,
		activityStart: input.activityStart ?? '',
		activityEnd: input.activityEnd ?? '',
		contactId: client,
		discountBasisPoints: discount,
		lines: readLines(data)
	};
}

export async function saleOptions() {
	const [contacts, categories, issuer] = await Promise.all([
		listContacts(),
		listCategories('INCOME'),
		organizationView()
	]);
	return {
		contacts: contacts.filter((c) => c.kind !== 'SUPPLIER' && c.active),
		categories,
		issuer
	};
}
