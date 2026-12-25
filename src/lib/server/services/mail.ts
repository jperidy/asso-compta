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

/** In development every message goes to this server (`host:port`), whatever the settings saved in the database say */
export const mailSink = () => process.env.MAIL_SINK?.trim() || '';

export async function isMailConfigured() {
	if (mailSink() && mailSink() !== 'memory') return true;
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

/** A copy of the production database restored on a laptop must not write to real people */
export function bulkRefusal(origin = process.env.ORIGIN ?? '') {
	if (mailSink()) return null;
	let host = '';
	try {
		host = new URL(origin).hostname;
	} catch {
		// No usable address: not production
	}
	const production = /^https:/.test(origin) && host && host !== 'localhost' && !/^127\./.test(host);
	return production
		? null
		: 'Les envois groupés sont refusés hors production : définissez MAIL_SINK (par exemple mail:1025) pour les envoyer vers Mailpit.';
}

export interface SentMail {
	from: unknown;
	to: string;
	subject: string;
	text: string;
	html?: string;
	headers?: Record<string, string>;
	replyTo?: string;
}

/** With `MAIL_SINK=memory` messages stay in memory: the tests read them, and nothing connects anywhere */
export const memoryMail = {
	sent: [] as SentMail[],
	/** Makes a message fail: return an SMTP code and a text for the addresses to refuse */
	reject: (() => null) as (to: string) => { code: number; message: string } | null
};

async function transport() {
	const s = await settings();
	const sink = mailSink();
	if (sink === 'memory') {
		return {
			s,
			from: { name: s.name, address: s.smtpFrom || 'contact@exemple.test' },
			mailer: {
				async sendMail(message: SentMail) {
					const refused = memoryMail.reject(message.to);
					if (refused)
						throw Object.assign(new Error(refused.message), { responseCode: refused.code });
					memoryMail.sent.push(message);
					return { messageId: `<${memoryMail.sent.length}@memory.test>` };
				},
				close() {}
			} as unknown as ReturnType<typeof createTransport>
		};
	}
	if (sink) {
		const [host = 'localhost', port = '1025'] = sink.split(':');
		return {
			s,
			from: { name: s.name, address: s.smtpFrom || 'contact@exemple.test' },
			mailer: createTransport({
				host,
				port: Number(port),
				secure: false,
				ignoreTLS: true,
				connectionTimeout: 5000
			})
		};
	}
	if (!s.smtpHost || !s.smtpFrom) {
		throw new BusinessError('L’envoi d’e-mails n’est pas configuré (Réglages, E-mail).');
	}
	return {
		s,
		from: { name: s.name, address: s.smtpFrom },
		mailer: createTransport({
			host: s.smtpHost,
			port: s.smtpPort,
			secure: s.smtpSecure,
			auth: s.smtpUser ? { user: s.smtpUser, pass: unseal(s.smtpPassword) } : undefined,
			connectionTimeout: 10000
		})
	};
}

export async function sendMail(to: string, subject: string, text: string) {
	const { mailer, from } = await transport();
	try {
		await mailer.sendMail({ from, to, subject, text });
	} catch (error) {
		console.error('Mail delivery failed', error);
		throw new BusinessError('L’e-mail n’a pas pu être envoyé. Vérifiez les réglages e-mail.');
	}
}

export interface Outgoing {
	to: string;
	subject: string;
	text: string;
	html: string;
	headers: Record<string, string>;
	replyTo?: string;
	from?: { name: string; address: string };
}

export interface DeliveryError {
	/** The server refused for good (5xx): the address is wrong */
	permanent: boolean;
	message: string;
}

/** One message of a group sending: the error is returned, not thrown, to be told apart */
export async function deliver(out: Outgoing): Promise<{ messageId: string } | DeliveryError> {
	let sender;
	try {
		sender = await transport();
	} catch (error) {
		return { permanent: false, message: (error as Error).message };
	}
	try {
		const info = await sender.mailer.sendMail({ ...out, from: out.from ?? sender.from });
		return { messageId: String(info.messageId ?? '') };
	} catch (error) {
		const e = error as { responseCode?: number; message?: string };
		const code = e.responseCode ?? 0;
		return {
			permanent: code >= 500 && code < 600,
			message: (e.message ?? 'Erreur d’envoi').slice(0, 450)
		};
	} finally {
		sender.mailer.close();
	}
}
