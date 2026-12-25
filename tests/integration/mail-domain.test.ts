import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { gatherDns, checkSendingDomains, type Lookup } from '#lib/server/services/mail-domain';
import { createSender } from '#lib/server/services/mail-sender';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
beforeAll(async () => {
	context = await freshDatabase();
});
afterAll(async () => context.dispose());

const zone: Record<string, string[]> = {
	'exemple.test': ['v=spf1 include:_spf.hebergeur.test ~all'],
	'_dmarc.exemple.test': ['v=DMARC1; p=quarantine; rua=mailto:a@exemple.test'],
	'default._domainkey.exemple.test': ['v=DKIM1; k=rsa; p=abc']
};
const lookup: Lookup = {
	txt: async (name) => zone[name] ?? [],
	mx: async (name) => (name === 'exemple.test' ? ['mx.exemple.test'] : []),
	addresses: async (name) => (name === 'smtp.hebergeur.test' ? ['192.0.2.10'] : [])
};

describe('domain check', () => {
	it('gathers what the DNS says and reports each domain of the senders', async () => {
		const dns = await gatherDns('exemple.test', 'smtp.hebergeur.test', lookup);
		expect(dns.dkim.map((k) => k.selector)).toEqual(['default']);
		expect(dns.smtpAddresses).toEqual(['192.0.2.10']);

		await db().organization.update({ where: { id: 1 }, data: { smtpHost: 'smtp.hebergeur.test' } });
		await createSender({ name: 'Secrétariat', email: 'contact@exemple.test', replyTo: '' });
		await createSender({ name: 'Autre', email: 'info@inconnu.test', replyTo: '' });
		const reports = await checkSendingDomains(lookup);
		expect(reports.map((r) => [r.domain, r.status])).toEqual([
			['exemple.test', 'ok'],
			['inconnu.test', 'problem']
		]);
	});

	it('says so when the DNS does not answer', async () => {
		const broken: Lookup = {
			...lookup,
			txt: async () => {
				throw new Error('timeout');
			}
		};
		const [report] = await checkSendingDomains(broken);
		expect(report!.checks[0]).toMatchObject({ status: 'warning' });
		expect(report!.checks[0]!.detail).toMatch(/n’a pas répondu/);
	});
});
