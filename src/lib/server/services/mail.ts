import { createTransport } from 'nodemailer';
import { db } from '../db';
import { BusinessError } from '../errors';
import { seal, unseal } from '../secrets';

export interface MailSettings {
	smtpHost: string;
	smtpPort: number;
	smtpSecure: boolean;
	smtpUser: string;
	smtpFrom: string;
	password: string;
}

const settings = () =>
	db().organization.findUniqueOrThrow({
		where: { id: 1 },
		omit: { smtpPassword: false }
	});

export async function isMailConfigured() {
	const { smtpHost, smtpFrom } = await settings();
	return Boolean(smtpHost && smtpFrom);
}

export async function saveMailSettings({ password, ...input }: MailSettings) {
	const current = await settings();
	let smtpPassword = current.smtpPassword;
	if (!input.smtpUser) smtpPassword = '';
	else if (password) smtpPassword = seal(password);
	await db().organization.update({ where: { id: 1 }, data: { ...input, smtpPassword } });
}

export async function sendMail(to: string, subject: string, text: string) {
	const s = await settings();
	if (!s.smtpHost || !s.smtpFrom) {
		throw new BusinessError('L’envoi d’e-mails n’est pas configuré (Réglages, E-mail).');
	}
	const transport = createTransport({
		host: s.smtpHost,
		port: s.smtpPort,
		secure: s.smtpSecure,
		auth: s.smtpUser ? { user: s.smtpUser, pass: unseal(s.smtpPassword) } : undefined,
		connectionTimeout: 10000
	});
	try {
		await transport.sendMail({ from: { name: s.name, address: s.smtpFrom }, to, subject, text });
	} catch (error) {
		console.error('Mail delivery failed', error);
		throw new BusinessError('L’e-mail n’a pas pu être envoyé. Vérifiez les réglages e-mail.');
	}
}
