import { z } from 'zod';
import { db } from './db';
import { BusinessError } from './errors';
import { checkbox, email, files, formatted, optionalDate, parse, required, text } from './forms';
import { formats, matches } from '#lib/domain/validation';
import { detectType } from './services/attachments';
import { saveMailSettings, sendMail } from './services/mail';
import { setSequenceStart } from './services/sales';

const update = (data: Parameters<ReturnType<typeof db>['organization']['update']>[0]['data']) =>
	db().organization.update({ where: { id: 1 }, data });

const count = z.coerce.number().int().min(0).max(100000);

const identity = {
	name: required,
	address: required,
	zipCode: required.refine((value) => matches('zip', value), formats.zip.message),
	city: required,
	email: z.email('Adresse e-mail invalide.'),
	phone: formatted('phone'),
	siret: formatted('siret'),
	apeCode: formatted('ape'),
	extraRegistration: text,
	rna: text,
	purpose: text
};

const documents = {
	vatMention: required,
	paymentTerms: required,
	quoteConditions: text,
	latePaymentTerms: text,
	bankDetails: text,
	quoteValidityDays: count,
	paymentDelayDays: count,
	fiscalYearStartMonth: z.coerce.number().int().min(1).max(12)
};

export async function saveIdentity(data: FormData) {
	await update(parse(identity, data));
}

export async function saveDocuments(data: FormData) {
	await update(parse(documents, data));
}

/** Expenses dated before this are not chased for a supporting document */
export async function saveReceipts(data: FormData) {
	await update(parse({ receiptsFrom: optionalDate.transform((value) => value ?? '') }, data));
}

export async function saveLogo(data: FormData) {
	const [file] = files(data);
	if (!file || file.size > 1024 * 1024) {
		throw new BusinessError('Choisissez une image de moins de 1 Mo.');
	}
	const content = Buffer.from(await file.arrayBuffer());
	const logoMimeType = detectType(content);
	if (logoMimeType !== 'image/png' && logoMimeType !== 'image/jpeg') {
		throw new BusinessError('Le logo doit être au format PNG ou JPEG.');
	}
	await update({ logo: content, logoMimeType });
}

export async function saveMail(data: FormData) {
	const input = parse(
		{
			smtpHost: required,
			smtpPort: z.coerce.number().int().min(1).max(65535),
			smtpSecure: checkbox,
			smtpUser: text,
			password: z.string().max(500).default(''),
			smtpFrom: email.refine(Boolean, 'Indiquez l’adresse d’expédition.')
		},
		data
	);
	await saveMailSettings(input);
}

export const testMail = (to: string) =>
	sendMail(to, 'Message de test', 'La configuration de l’envoi d’e-mails fonctionne.\n');

export async function saveNumbering(data: FormData) {
	const { kind, year, next } = parse(
		{
			kind: z.enum(['QUOTE', 'INVOICE', 'CREDIT_NOTE']),
			year: z.string().regex(/^\d{4}$/, 'Année sur 4 chiffres.'),
			next: z.coerce.number().int().min(1, 'Au moins 1.')
		},
		data
	);
	await setSequenceStart(kind, year, next);
}
