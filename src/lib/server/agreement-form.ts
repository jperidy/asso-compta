import { z } from 'zod';
import { hundredths, optionalDate, optionalId, parse, required, text } from './forms';
import type { AgreementInput } from './services/agreements';

export const readAgreement = (data: FormData): AgreementInput => {
	const input = parse(
		{
			title: required,
			reference: text,
			kind: z.enum(['SUBSIDY', 'PARTNERSHIP', 'PREMISES', 'SERVICE', 'SPONSORSHIP', 'OTHER']),
			direction: z.enum(['in', 'out']).default('in'),
			contactId: optionalId,
			funderId: optionalId,
			signedDate: optionalDate,
			startDate: optionalDate,
			endDate: optionalDate,
			reportDueDate: optionalDate,
			amount: z
				.string()
				.default('')
				.transform((value) => value || '0')
				.pipe(hundredths),
			inKind: z
				.string()
				.default('')
				.transform((value) => value || '0')
				.pipe(hundredths),
			notes: text
		},
		data
	);
	const { direction, amount, inKind, ...rest } = input;
	return {
		...rest,
		incoming: direction === 'in',
		amountCents: amount,
		inKindCents: inKind,
		signedDate: rest.signedDate ?? '',
		startDate: rest.startDate ?? '',
		endDate: rest.endDate ?? '',
		reportDueDate: rest.reportDueDate ?? ''
	};
};
