import { kindFrom } from '#lib/domain/contact-roles';
import { BusinessError } from './errors';
import { checkbox, email, formatted, iban, optionalId, parse, required, text } from './forms';
import type { BillingInput } from './services/contact-links';
import type { ContactInput } from './services/directory';

const uses = { supplier: checkbox, client: checkbox };
const billing = {
	attention: text,
	siret: formatted('siret'),
	iban,
	notes: text,
	defaultCategoryId: optionalId
};

export const wantsBilling = (data: FormData) => {
	const { supplier, client } = parse(uses, data);
	return supplier || client;
};

/** An invoicing record of its own; `before`: the kind it keeps when it is offered nowhere any more */
export function readContact(data: FormData, before?: ContactInput['kind']): ContactInput {
	const { supplier, client, ...input } = parse(
		{
			...uses,
			...billing,
			name: required,
			address: text,
			zipCode: formatted('foreignZip'),
			city: text,
			email,
			phone: formatted('phone')
		},
		data
	);
	if (!before && !supplier && !client)
		throw new BusinessError('Cochez au moins un usage : client ou fournisseur.');
	return { ...input, ...kindFrom({ supplier, client }, before) };
}

/** What a person of the register is used for in the expenses and the invoices */
export const readBilling = (data: FormData): BillingInput =>
	parse({ ...uses, ...billing, name: text }, data);
