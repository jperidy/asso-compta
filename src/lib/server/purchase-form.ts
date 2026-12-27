import {
	checkbox,
	date,
	email,
	formatted,
	hundredths,
	optionalDate,
	optionalId,
	id,
	parse,
	required,
	text
} from './forms';
import { BusinessError } from './errors';
import { db } from './db';
import type { ContactKind } from './generated/prisma/client';
import { offerAs, saveContact } from './services/directory';
import type { PurchaseInput } from './services/purchases';

const details = {
	attention: text,
	address: text,
	zipCode: formatted('foreignZip'),
	city: text,
	email,
	phone: formatted('phone')
};

export async function resolveContact(
	contactId: number | null,
	newName: string,
	kind: ContactKind,
	data: FormData
) {
	if (!newName) return contactId;
	const existing = await db().contact.findUnique({ where: { name: newName } });
	if (existing) {
		await offerAs(existing, kind);
		return existing.id;
	}
	const created = await saveContact({
		...parse(details, data),
		name: newName,
		kind,
		siret: '',
		iban: '',
		notes: '',
		defaultCategoryId: null
	});
	return created.id;
}

export async function readPurchase(data: FormData): Promise<PurchaseInput> {
	const { amount, newContact, contactId, ...input } = parse(
		{
			contactId: optionalId,
			newContact: text,
			claimantName: text,
			label: required,
			supplierRef: text,
			invoiceDate: date,
			dueDate: optionalDate,
			amount: hundredths,
			categoryId: id,
			axisValueId: optionalId,
			needsReview: checkbox
		},
		data
	);
	if (!input.claimantName && !contactId && !newContact) {
		throw new BusinessError('Indiquez un fournisseur ou la personne à rembourser.');
	}
	const supplier = input.claimantName
		? null
		: await resolveContact(contactId, newContact, 'SUPPLIER', data);
	if (supplier) {
		await db().contact.updateMany({
			where: { id: supplier, defaultCategoryId: null },
			data: { defaultCategoryId: input.categoryId }
		});
	}
	return { ...input, contactId: supplier, amountCents: amount };
}
