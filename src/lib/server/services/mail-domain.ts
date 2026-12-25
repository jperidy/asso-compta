import { Resolver } from 'node:dns/promises';
import {
	checkDomainDns,
	dkimSelectors,
	worstStatus,
	type DomainCheck,
	type DomainDns
} from '#lib/domain/mail-domain';
import { db } from '../db';

export interface Lookup {
	txt(name: string): Promise<string[]>;
	mx(name: string): Promise<string[]>;
	addresses(name: string): Promise<string[]>;
}

const missing = new Set([
	'ENODATA',
	'ENOTFOUND',
	'NXDOMAIN',
	'ENOENT',
	'ESERVFAIL',
	'ECONNREFUSED',
	'ETIMEOUT'
]);

export function dnsLookup(timeout = 3000): Lookup {
	const resolver = new Resolver({ timeout, tries: 1 });
	const safe = async <T>(run: () => Promise<T[]>) => {
		try {
			return await run();
		} catch (error) {
			if (missing.has((error as { code?: string }).code ?? '')) return [];
			throw error;
		}
	};
	return {
		txt: (name) =>
			safe(async () => (await resolver.resolveTxt(name)).map((parts) => parts.join(''))),
		mx: (name) =>
			safe(async () =>
				(await resolver.resolveMx(name))
					.sort((a, b) => a.priority - b.priority)
					.map((m) => m.exchange)
			),
		addresses: (name) =>
			safe(async () => [
				...(await resolver.resolve4(name).catch(() => [])),
				...(await resolver.resolve6(name).catch(() => []))
			])
	};
}

export async function gatherDns(
	domain: string,
	smtpHost: string,
	lookup: Lookup
): Promise<DomainDns> {
	const [txt, mx, a] = await Promise.all([
		lookup.txt(domain),
		lookup.mx(domain),
		lookup.addresses(domain)
	]);
	const exists = txt.length > 0 || mx.length > 0 || a.length > 0;
	if (!exists)
		return { exists, mx, txt, dmarc: [], dkim: [], dkimTried: [], smtpHost, smtpAddresses: [] };
	const [dmarc, smtpAddresses, keys] = await Promise.all([
		lookup.txt(`_dmarc.${domain}`),
		smtpHost ? lookup.addresses(smtpHost) : Promise.resolve([]),
		Promise.all(
			dkimSelectors.map(async (selector) => ({
				selector,
				records: await lookup.txt(`${selector}._domainkey.${domain}`)
			}))
		)
	]);
	return {
		exists,
		mx,
		txt,
		dmarc,
		dkim: keys
			.filter((k) => k.records.some((r) => /v=DKIM1|p=/i.test(r)))
			.map((k) => ({ selector: k.selector, record: k.records[0]! })),
		dkimTried: dkimSelectors,
		smtpHost,
		smtpAddresses
	};
}

export interface DomainReport {
	domain: string;
	checks: DomainCheck[];
	status: ReturnType<typeof worstStatus>;
	/** The addresses of this domain messages leave from */
	senders: string[];
}

/** The domains messages are sent from: those of the sender addresses, or of the e-mail settings when none */
export async function sendingDomains() {
	const org = await db().organization.findUniqueOrThrow({ where: { id: 1 } });
	const senders = await db().mailSender.findMany();
	const addresses = senders.length
		? senders.map((s) => s.email)
		: org.smtpFrom
			? [org.smtpFrom]
			: [];
	const byDomain = new Map<string, string[]>();
	for (const email of addresses) {
		const domain = email.split('@')[1]?.toLowerCase();
		if (domain) byDomain.set(domain, [...(byDomain.get(domain) ?? []), email]);
	}
	return {
		smtpHost: org.smtpHost,
		domains: [...byDomain].map(([domain, list]) => ({ domain, senders: list }))
	};
}

export async function checkSendingDomains(lookup: Lookup = dnsLookup()): Promise<DomainReport[]> {
	const { smtpHost, domains } = await sendingDomains();
	return Promise.all(
		domains.map(async ({ domain, senders }) => {
			let checks: DomainCheck[];
			try {
				checks = checkDomainDns(domain, await gatherDns(domain, smtpHost, lookup));
			} catch (error) {
				checks = [
					{
						id: 'domain',
						label: 'Consultation du DNS',
						status: 'warning',
						detail: `Le DNS n’a pas répondu (${(error as Error).message}).`,
						advice: 'Réessayez dans un moment ; si cela persiste, vérifiez la connexion du serveur.'
					}
				];
			}
			return { domain, checks, status: worstStatus(checks), senders };
		})
	);
}
