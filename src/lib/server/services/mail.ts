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
	reject: (() => null) as (to: string) => { code: number; message: string } | null,
	/** Accounts whose password the server refuses */
	refuseLogin: (() => false) as (user: string) => boolean,
	/** The account each message of `sent` went through */
	logins: [] as string[]
};

const loginRefused = (error: unknown) => {
	const { code, responseCode = 0 } = error as { code?: string; responseCode?: number };
	return code === 'EAUTH' && !(responseCode >= 400 && responseCode < 500);
};

/** The mailbox of the address when its password is known, else the account of the e-mail settings */
async function accountOf(s: Awaited<ReturnType<typeof settings>>, senderId?: number | null) {
	const sender = senderId
		? await db().mailSender.findUnique({
				where: { id: senderId },
				select: { email: true, smtpPassword: true }
			})
		: null;
	return sender?.smtpPassword
		? { user: sender.email, sealed: sender.smtpPassword }
		: { user: s.smtpUser, sealed: s.smtpPassword };
}

function open({ user, sealed }: { user: string; sealed: string }) {
	if (!user) return undefined;
	try {
		return { user, pass: unseal(sealed) };
	} catch {
		throw new BusinessError(
			`Le mot de passe enregistré pour ${user} ne peut pas être lu : ressaisissez-le dans les réglages.`
		);
	}
}

const memoryLogin = (user: string) => {
	if (memoryMail.refuseLogin(user))
		throw Object.assign(new Error('535 Incorrect authentication data'), {
			code: 'EAUTH',
			responseCode: 535
		});
};

/**
 * Tries the password of a mailbox on the server of the e-mail settings. False when the server could not
 * be asked (not configured, out of reach, development catcher): nothing is known then.
 */
export async function checkMailbox(user: string, pass: string) {
	const refused = new BusinessError(
		`Le serveur d’envoi refuse ce mot de passe pour ${user} : rien n’a été enregistré.`
	);
	if (mailSink()) {
		if (mailSink() === 'memory' && memoryMail.refuseLogin(user)) throw refused;
		return false;
	}
	const s = await settings();
	if (!s.smtpHost) return false;
	const mailer = createTransport({
		host: s.smtpHost,
		port: s.smtpPort,
		secure: s.smtpSecure,
		auth: { user, pass },
		connectionTimeout: 10000,
		greetingTimeout: 10000
	});
	try {
		await mailer.verify();
		return true;
	} catch (error) {
		if (loginRefused(error)) throw refused;
		console.error('Mailbox could not be checked', error);
		return false;
	} finally {
		mailer.close();
	}
}

async function transport(senderId?: number | null) {
	const s = await settings();
	const account = await accountOf(s, senderId);
	const sink = mailSink();
	if (sink === 'memory') {
		return {
			s,
			from: { name: s.name, address: s.smtpFrom || 'contact@exemple.test' },
			mailer: {
				async sendMail(message: SentMail) {
					memoryLogin(account.user);
					const refused = memoryMail.reject(message.to);
					if (refused)
						throw Object.assign(new Error(refused.message), { responseCode: refused.code });
					memoryMail.sent.push(message);
					memoryMail.logins.push(account.user);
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
			auth: open(account),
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
	/** The address of the settings it leaves from: its own mailbox is used when its password is known */
	senderId?: number | null;
}

/**
 * The connection never opened, so nothing was sent. One lost later may come after the message was
 * taken: trying again at once could send it twice.
 */
export function neverReached(error: unknown) {
	const { code, syscall, timeoutType } = error as Record<string, unknown>;
	return (
		code === 'EDNS' ||
		syscall === 'connect' ||
		syscall === 'getaddrinfo' ||
		timeoutType === 'CONNECT_TIMEOUT' ||
		timeoutType === 'GREETING_TIMEOUT'
	);
}

export interface DeliveryError {
	/** The server refused the sender's account or address: the recipient has nothing to do with it */
	senderRefused: boolean;
	/** The server refused for good (5xx): the address is wrong */
	permanent: boolean;
	/** No answer from the server at all: the recipient has nothing to do with it either */
	unreachable?: boolean;
	message: string;
}

/** One message of a group sending: the error is returned, not thrown, to be told apart */
export async function deliver({
	senderId,
	...out
}: Outgoing): Promise<{ messageId: string } | DeliveryError> {
	let sender;
	try {
		sender = await transport(senderId);
	} catch (error) {
		return {
			senderRefused: error instanceof BusinessError,
			permanent: false,
			message: (error as Error).message
		};
	}
	try {
		const info = await sender.mailer.sendMail({ ...out, from: out.from ?? sender.from });
		return { messageId: String(info.messageId ?? '') };
	} catch (error) {
		const e = error as { responseCode?: number; command?: string; message?: string };
		const code = e.responseCode ?? 0;
		const permanent = code >= 500 && code < 600;
		return {
			senderRefused: loginRefused(error) || (permanent && e.command === 'MAIL FROM'),
			permanent,
			unreachable: neverReached(error),
			message: (e.message ?? 'Erreur d’envoi').slice(0, 450)
		};
	} finally {
		sender.mailer.close();
	}
}
