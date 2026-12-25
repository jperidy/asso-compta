import { describe, expect, it } from 'vitest';
import {
	checkDomainDns,
	dkimSelectors,
	spfLookups,
	worstStatus,
	type DomainDns
} from '../../src/lib/domain/mail-domain';

const good: DomainDns = {
	exists: true,
	mx: ['mx.exemple.test'],
	txt: ['v=spf1 include:_spf.hebergeur.test ~all'],
	dmarc: ['v=DMARC1; p=quarantine; rua=mailto:dmarc@exemple.test'],
	dkim: [{ selector: 'default', record: 'v=DKIM1; k=rsa; p=abc' }],
	dkimTried: dkimSelectors,
	smtpHost: 'smtp.hebergeur.test',
	smtpAddresses: ['192.0.2.10']
};

const statusOf = (dns: Partial<DomainDns>, id: string) =>
	checkDomainDns('exemple.test', { ...good, ...dns }).find((c) => c.id === id)!;

describe('domain readiness', () => {
	it('finds nothing to fix on a domain that is set up', () => {
		const checks = checkDomainDns('exemple.test', good);
		expect(checks.map((c) => c.status)).toEqual(['ok', 'ok', 'ok', 'ok']);
		expect(worstStatus(checks)).toBe('ok');
	});

	it('reports a domain that does not exist', () => {
		const [check] = checkDomainDns('inconnu.test', { ...good, exists: false });
		expect(check).toMatchObject({ id: 'domain', status: 'problem' });
	});

	it('judges the SPF record', () => {
		expect(statusOf({ txt: [] }, 'spf').status).toBe('problem');
		expect(statusOf({ txt: [] }, 'spf').advice).toMatch(/v=spf1/);
		expect(statusOf({ txt: ['v=spf1 a ~all', 'v=spf1 mx -all'] }, 'spf').detail).toMatch(
			/2 enregistrements/
		);
		expect(statusOf({ txt: ['v=spf1 include:_spf.hebergeur.test +all'] }, 'spf').status).toBe(
			'problem'
		);
		expect(statusOf({ txt: ['v=spf1 include:_spf.hebergeur.test'] }, 'spf').status).toBe('warning');
		expect(statusOf({ txt: ['v=spf1 include:_spf.autre.test ~all'] }, 'spf')).toMatchObject({
			status: 'warning',
			detail: expect.stringContaining('smtp.hebergeur.test')
		});
		expect(statusOf({ txt: ['v=spf1 ip4:192.0.2.10 -all'] }, 'spf').status).toBe('ok');
		expect(statusOf({ txt: ['v=spf1 mx ~all'] }, 'spf').status).toBe('ok');
		const many = `v=spf1 ${Array.from({ length: 11 }, (_, i) => `include:s${i}.test`).join(' ')} ~all`;
		expect(spfLookups(many)).toBe(11);
		expect(statusOf({ txt: [many] }, 'spf').status).toBe('problem');
	});

	it('judges DMARC and DKIM', () => {
		expect(statusOf({ dmarc: [] }, 'dmarc').status).toBe('problem');
		expect(statusOf({ dmarc: ['v=DMARC1; p=none'] }, 'dmarc').status).toBe('warning');
		expect(statusOf({ dmarc: ['v=DMARC1; p=reject'] }, 'dmarc').status).toBe('info');
		expect(statusOf({ dkim: [] }, 'dkim').status).toBe('warning');
		expect(statusOf({ dkim: [] }, 'dkim').advice).toMatch(/DKIM/);
	});

	it('warns when no mail server receives the replies', () => {
		expect(statusOf({ mx: [] }, 'mx').status).toBe('warning');
	});
});
