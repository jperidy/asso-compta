import { z } from 'zod';
import { formatted, parse, text } from './forms';
import type { PersonInput } from './services/members';

export const readPerson = (data: FormData): PersonInput => {
	const input = parse(
		{
			kind: z.enum(['INDIVIDUAL', 'ORGANISATION']),
			organisationType: text,
			organisationName: text,
			lastName: text,
			firstName: text,
			birthDate: text,
			email: text,
			mobile: formatted('phone'),
			phone: formatted('phone'),
			address: text,
			zipCode: formatted('foreignZip'),
			city: text,
			country: text,
			passportNumber: text,
			note: text
		},
		data
	);
	return input;
};
