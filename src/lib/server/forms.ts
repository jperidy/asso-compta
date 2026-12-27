import { fail, type RequestEvent } from '@sveltejs/kit';
import { z } from 'zod';
import { isIsoDate } from '#lib/domain/dates';
import { localPath, originParam, withOrigin } from '#lib/domain/navigation';
import { today } from '#lib/domain/dates';
import { parseHundredths } from '#lib/domain/money';
import { formats, isIban, matches, type FormatName } from '#lib/domain/validation';
import { BusinessError } from './errors';
import { redirectWith } from './flash';

export const text = z.string().trim().max(2000).default('');
export const required = z.string().trim().min(1, 'Ce champ est obligatoire.').max(500);
export const date = z.string().refine(isIsoDate, 'Indiquez une date valide.');
export const optionalDate = z
	.string()
	.default('')
	.refine((value) => !value || isIsoDate(value), 'Indiquez une date valide.')
	.transform((value) => value || null);
export const id = z.coerce.number('Faites un choix.').int().positive('Faites un choix.');
export const optionalId = z
	.string()
	.default('')
	.transform((value) => (value ? Number(value) : null));
export const hundredths = z.string().transform((value, context) => {
	const parsed = parseHundredths(value);
	if (parsed !== null) return parsed;
	context.addIssue({ code: 'custom', message: 'Indiquez un nombre, par exemple 12,50.' });
	return z.NEVER;
});
export const optionalHundredths = z
	.string()
	.default('')
	.pipe(z.string().transform((value) => value || '0'))
	.pipe(hundredths);
export const optionalCount = z
	.string()
	.default('')
	.transform((value) => value.trim())
	.refine((value) => !value || /^[1-9]\d{0,5}$/.test(value), 'Indiquez un nombre entier positif.')
	.transform((value) => (value ? Number(value) : null));
export const percent = hundredths.refine(
	(value) => value >= 0 && value <= 10000,
	'Indiquez un pourcentage entre 0 et 100.'
);
export const pastDate = date.refine(
	(value) => value <= today(),
	'La date ne peut pas être future.'
);
export const email = z.union([z.literal(''), z.email('Adresse e-mail invalide.')]).default('');
export const formatted = (name: FormatName) =>
	z
		.string()
		.trim()
		.default('')
		.refine((value) => !value || matches(name, value), formats[name].message);
export const iban = z
	.string()
	.trim()
	.default('')
	.refine((value) => !value || isIban(value), 'IBAN invalide : vérifiez sa saisie.');
export const checkbox = z
	.string()
	.optional()
	.transform((value) => value === 'on');
export const paymentMethod = z.enum(
	['TRANSFER', 'CARD', 'DIRECT_DEBIT', 'CHEQUE', 'CASH'],
	'Choisissez un mode de paiement.'
);

export const counterPaymentMethod = z.enum(
	['CASH', 'CARD', 'CHEQUE', 'HOLIDAY_VOUCHER', 'TRANSFER', 'OTHER'],
	'Choisissez un moyen de paiement.'
);

export function confirmedPassword(data: FormData) {
	const { password, confirmation } = parse(
		{ password: required, confirmation: z.string().default('') },
		data
	);
	if (password !== confirmation) {
		throw new BusinessError('Les deux mots de passe ne sont pas identiques.');
	}
	return password;
}

export function values(data: FormData) {
	const result: Record<string, string> = {};
	for (const [key, value] of data) {
		if (typeof value === 'string' && !key.toLowerCase().includes('password')) result[key] = value;
	}
	return result;
}

/** Every value of the boxes ticked under one name, to tick them again after an error */
const lists = (data: FormData) =>
	Object.fromEntries(
		[...new Set(data.keys())]
			.filter((key) => !key.toLowerCase().includes('password'))
			.map((key) => [key, data.getAll(key).filter((value) => typeof value === 'string')])
	) as Record<string, string[]>;

export function parse<T extends z.ZodRawShape>(shape: T, data: FormData) {
	const entries = Object.fromEntries([...data].filter(([, value]) => typeof value === 'string'));
	return z.object(shape).parse(entries);
}

export const files = (data: FormData, name = 'files') =>
	data.getAll(name).filter((value): value is File => value instanceof File && value.size > 0);

/** Where a task started from a list or the dashboard ends, otherwise the given page */
export const cameFrom = (data: FormData, fallback: string) =>
	localPath(data.get(originParam)) ?? fallback;

/** A page of the same task: the way back is kept */
export const keepOrigin = (data: FormData, path: string) =>
	withOrigin(path, localPath(data.get(originParam)));

export function action<Event extends RequestEvent, Result>(
	handler: (data: FormData, event: Event) => Promise<Result>
) {
	return async (event: Event) => {
		const data = await event.request.formData();
		try {
			const result = await handler(data, event);
			// A task begun from a list or the dashboard ends there, so that the next one can be handled
			const origin = localPath(data.get(originParam));
			if (origin && result && typeof result === 'object' && 'done' in result) {
				redirectWith(event.cookies, origin, String(result.done));
			}
			return result;
		} catch (error) {
			if (error instanceof z.ZodError) {
				const errors: Record<string, string> = {};
				for (const issue of error.issues) errors[String(issue.path[0])] ??= issue.message;
				return fail(400, {
					message: 'Certains champs sont à corriger.',
					errors,
					values: values(data),
					lists: lists(data)
				});
			}
			// Another change was saved at the same moment and the database refused this one
			if ((error as { code?: string }).code === 'P2034') {
				return fail(409, {
					message: 'Une autre modification était en cours : recommencez.',
					errors: {} as Record<string, string>,
					values: values(data),
					lists: lists(data)
				});
			}
			if (error instanceof BusinessError) {
				return fail(400, {
					message: error.message,
					errors: (error.field ? { [error.field]: error.message } : {}) as Record<string, string>,
					values: values(data),
					lists: lists(data)
				});
			}
			throw error;
		}
	};
}
