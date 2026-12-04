import { z } from 'zod';
import { email, formatted, iban, optionalId, parse, required, text } from './forms';

export const readContact = (data: FormData) =>
	parse(
		{
			name: required,
			kind: z.enum(['SUPPLIER', 'CLIENT', 'BOTH']),
			attention: text,
			address: text,
			zipCode: formatted('foreignZip'),
			city: text,
			email,
			phone: formatted('phone'),
			siret: formatted('siret'),
			iban,
			notes: text,
			defaultCategoryId: optionalId
		},
		data
	);
