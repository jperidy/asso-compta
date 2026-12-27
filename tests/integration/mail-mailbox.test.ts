import { createServer, type Server } from 'node:net';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { checkMailbox, deliver, saveMailSettings } from '#lib/server/services/mail';
import { createSender } from '#lib/server/services/mail-sender';
import { freshDatabase } from './setup';

/** Just enough SMTP to accept one password and write down who logged in */
const logins: string[] = [];
let server: Server;
let context: Awaited<ReturnType<typeof freshDatabase>>;
let sink: string | undefined;

beforeAll(async () => {
	sink = process.env.MAIL_SINK;
	delete process.env.MAIL_SINK;
	context = await freshDatabase();
	server = createServer((socket) => {
		let inData = false;
		socket.on('error', () => {});
		socket.write('220 test\r\n');
		socket.on('data', (chunk) => {
			const line = chunk.toString();
			if (inData) {
				if (!line.endsWith('\r\n.\r\n')) return;
				inData = false;
				socket.write('250 ok\r\n');
			} else if (/^EHLO/i.test(line)) socket.write('250-test\r\n250 AUTH PLAIN\r\n');
			else if (/^AUTH PLAIN /i.test(line)) {
				const [, user, pass] = Buffer.from(line.slice(11), 'base64').toString().split('\0');
				if (pass === 'bon') logins.push(user!);
				socket.write(pass === 'bon' ? '235 ok\r\n' : '535 Incorrect authentication data\r\n');
			} else if (/^DATA/i.test(line)) {
				inData = true;
				socket.write('354 go\r\n');
			} else if (/^QUIT/i.test(line)) socket.end('221 bye\r\n');
			else socket.write('250 ok\r\n');
		});
	});
	await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
	await saveMailSettings({
		smtpHost: '127.0.0.1',
		smtpPort: (server.address() as AddressInfo).port,
		smtpSecure: false,
		smtpUser: 'general@exemple.test',
		smtpFrom: 'general@exemple.test',
		password: 'bon'
	});
});
afterAll(async () => {
	if (sink !== undefined) process.env.MAIL_SINK = sink;
	await new Promise((resolve) => server.close(resolve));
	await context.dispose();
});

const message = (senderId: number | null) => ({
	to: 'lecteur@exemple.test',
	subject: 'x',
	text: 'x',
	html: 'x',
	headers: {},
	senderId
});

it('asks the server about a password before saving it', async () => {
	expect(await checkMailbox('bureau@exemple.test', 'bon')).toBe(true);
	const sender = { name: 'Bureau', email: 'bureau@exemple.test', replyTo: '' };
	await expect(createSender({ ...sender, password: 'faux' })).rejects.toThrow(/refuse ce mot/);
	expect(await db().mailSender.count()).toBe(0);
});

it('logs in as the address, or as the general account without a password', async () => {
	const own = await createSender({
		name: 'Bureau',
		email: 'bureau@exemple.test',
		replyTo: '',
		password: 'bon'
	});
	const shared = await createSender({ name: 'Stages', email: 'stages@exemple.test', replyTo: '' });
	logins.length = 0;
	expect(await deliver(message(own.id))).toHaveProperty('messageId');
	expect(await deliver(message(shared.id))).toHaveProperty('messageId');
	expect(logins).toEqual(['bureau@exemple.test', 'general@exemple.test']);
});

it('tells a refused account from a refused recipient', async () => {
	const org = await db().organization.findUniqueOrThrow({ where: { id: 1 } });
	await saveMailSettings({
		smtpHost: org.smtpHost!,
		smtpPort: org.smtpPort,
		smtpSecure: false,
		smtpUser: 'general@exemple.test',
		smtpFrom: 'general@exemple.test',
		password: 'faux'
	});
	expect(await deliver(message(null))).toMatchObject({ senderRefused: true });
});

it('does not conclude anything when the server is out of reach', async () => {
	await db().organization.update({ where: { id: 1 }, data: { smtpPort: 1 } });
	expect(await checkMailbox('bureau@exemple.test', 'bon')).toBe(false);
});
