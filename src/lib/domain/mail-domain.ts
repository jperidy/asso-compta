/**
 * What the DNS of a sending domain says about its readiness to send e-mail (SPF, DKIM, DMARC, MX),
 * in words, with what to do about each finding. Pure: the lookups are made elsewhere.
 */

export type CheckStatus = 'ok' | 'info' | 'warning' | 'problem';

export interface DomainCheck {
	id: 'domain' | 'mx' | 'spf' | 'dkim' | 'dmarc';
	label: string;
	status: CheckStatus;
	detail: string;
	advice?: string;
}

export interface DomainDns {
	exists: boolean;
	mx: string[];
	/** TXT records of the domain itself */
	txt: string[];
	/** TXT records of _dmarc.<domain> */
	dmarc: string[];
	/** DKIM keys found, by selector */
	dkim: { selector: string; record: string }[];
	dkimTried: string[];
	/** The server the messages go through, and the addresses it answers on */
	smtpHost: string;
	smtpAddresses: string[];
}

export const dkimSelectors = [
	'default',
	'mail',
	'dkim',
	'google',
	'selector1',
	'selector2',
	's1',
	's2',
	'k1',
	'k2',
	'smtp'
];

const spfRecords = (txt: string[]) => txt.filter((record) => /^v=spf1(\s|$)/i.test(record.trim()));

/** The DNS lookups an SPF record asks for: more than ten makes it invalid (RFC 7208, 4.6.4) */
export function spfLookups(record: string) {
	return record
		.split(/\s+/)
		.filter(
			(term) =>
				/^[+\-~?]?(include:|a(:|\/|$)|mx(:|\/|$)|ptr|exists:)/i.test(term) ||
				/^redirect=/i.test(term)
		).length;
}

const family = (host: string) => host.toLowerCase().split('.').slice(-2).join('.');

function spfCovers(record: string, dns: DomainDns) {
	const terms = record.toLowerCase().split(/\s+/);
	if (terms.some((t) => /^[+]?(a|mx)([:/]|$)/.test(t))) return true;
	if (dns.smtpAddresses.some((ip) => terms.some((t) => t === `ip4:${ip}` || t === `ip6:${ip}`)))
		return true;
	if (!dns.smtpHost) return true;
	const host = family(dns.smtpHost);
	return terms.some(
		(t) =>
			(t.startsWith('include:') || t.startsWith('redirect=')) &&
			family(t.replace(/^[^:=]*[:=]/, '')) === host
	);
}

function spfCheck(dns: DomainDns): DomainCheck {
	const label = 'SPF (qui a le droit d’envoyer)';
	const records = spfRecords(dns.txt);
	if (!records.length)
		return {
			id: 'spf',
			label,
			status: 'problem',
			detail:
				'Aucun enregistrement SPF : les messages risquent d’être refusés ou classés en indésirables.',
			advice:
				'Ajoutez chez votre gestionnaire de domaine un enregistrement TXT « v=spf1 include:<serveur de votre hébergeur> ~all ». Votre hébergeur donne la valeur exacte (chez o2switch : cPanel, Délivrabilité e-mail).'
		};
	if (records.length > 1)
		return {
			id: 'spf',
			label,
			status: 'problem',
			detail: `${records.length} enregistrements SPF : le SPF est alors invalide et ignoré.`,
			advice: 'Fusionnez-les en un seul enregistrement TXT qui commence par « v=spf1 ».'
		};
	const record = records[0]!.trim();
	const ending = /\s([+\-~?]?)all\s*$/i.exec(record)?.[1] ?? null;
	if (spfLookups(record) > 10)
		return {
			id: 'spf',
			label,
			status: 'problem',
			detail: `Le SPF demande plus de 10 consultations DNS (${spfLookups(record)}) : il est invalide.`,
			advice:
				'Retirez les services que vous n’utilisez plus (include:) ou remplacez-les par leurs adresses (ip4:).'
		};
	if (ending === null || ending === '?' || ending === '+')
		return {
			id: 'spf',
			label,
			status: ending === '+' ? 'problem' : 'warning',
			detail:
				ending === '+'
					? 'Le SPF autorise tout le monde à envoyer en votre nom (+all).'
					: 'Le SPF ne dit pas ce qu’il faut faire des envois non autorisés.',
			advice: 'Terminez l’enregistrement par « ~all » (ou « -all » quand tout fonctionne).'
		};
	if (!spfCovers(record, dns))
		return {
			id: 'spf',
			label,
			status: 'warning',
			detail: `Le serveur d’envoi (${dns.smtpHost}) ne semble pas autorisé par le SPF.`,
			advice: `Ajoutez le « include: » indiqué par votre hébergeur pour ${dns.smtpHost}, ou son adresse en « ip4: ».`
		};
	return {
		id: 'spf',
		label,
		status: 'ok',
		detail: ending === '-' ? 'SPF en place, strict (-all).' : 'SPF en place (~all).'
	};
}

function dkimCheck(dns: DomainDns): DomainCheck {
	const label = 'DKIM (signature des messages)';
	if (dns.dkim.length)
		return {
			id: 'dkim',
			label,
			status: 'ok',
			detail: `Clé de signature trouvée (sélecteur « ${dns.dkim.map((k) => k.selector).join('», «')} »).`
		};
	return {
		id: 'dkim',
		label,
		status: 'warning',
		detail: `Aucune clé DKIM trouvée avec les sélecteurs usuels (${dns.dkimTried.join(', ')}). Si votre hébergeur en utilise un autre, ce contrôle ne peut pas le deviner.`,
		advice:
			'Activez la signature DKIM chez votre hébergeur (chez o2switch : cPanel, Délivrabilité e-mail, « Réparer ») ; sans elle, Gmail et les autres classent plus facilement en indésirables.'
	};
}

function dmarcCheck(dns: DomainDns): DomainCheck {
	const label = 'DMARC (que faire des messages douteux)';
	const record = dns.dmarc.find((r) => /^v=DMARC1/i.test(r.trim()));
	if (!record)
		return {
			id: 'dmarc',
			label,
			status: 'problem',
			detail:
				'Aucun enregistrement DMARC. Gmail et Yahoo l’exigent des expéditeurs de messages en nombre.',
			advice:
				'Ajoutez un enregistrement TXT « _dmarc » : « v=DMARC1; p=none; rua=mailto:<votre adresse> » pour commencer (surveillance seule), puis passez à « p=quarantine » une fois les rapports sains.'
		};
	const policy = /;\s*p=(\w+)/i.exec(`;${record.replace(/\s+/g, ' ')}`)?.[1]?.toLowerCase();
	const hasReports = /\brua=/i.test(record);
	if (policy === 'none')
		return {
			id: 'dmarc',
			label,
			status: 'warning',
			detail:
				'DMARC en surveillance seule (p=none) : il n’empêche pas l’usurpation de votre domaine.',
			advice: `Quand SPF et DKIM sont en place, passez à « p=quarantine ».${hasReports ? '' : ' Ajoutez « rua=mailto:… » pour recevoir les rapports.'}`
		};
	return {
		id: 'dmarc',
		label,
		status: hasReports ? 'ok' : 'info',
		detail: `DMARC en place (p=${policy ?? '?'}).`,
		advice: hasReports ? undefined : 'Ajoutez « rua=mailto:… » pour recevoir les rapports d’échec.'
	};
}

export function checkDomainDns(domain: string, dns: DomainDns): DomainCheck[] {
	if (!dns.exists)
		return [
			{
				id: 'domain',
				label: 'Nom de domaine',
				status: 'problem',
				detail: `Le domaine « ${domain} » n’existe pas dans le DNS.`,
				advice: 'Vérifiez l’adresse d’expédition : elle doit finir par le nom de votre domaine.'
			}
		];
	return [
		dns.mx.length
			? {
					id: 'mx',
					label: 'Réception des réponses (MX)',
					status: 'ok',
					detail: `Serveur de réception : ${dns.mx.join(', ')}.`
				}
			: {
					id: 'mx',
					label: 'Réception des réponses (MX)',
					status: 'warning',
					detail:
						'Aucun serveur de réception (MX) : les réponses à vos messages ne vous parviendraient pas.',
					advice: 'Ajoutez les enregistrements MX donnés par votre hébergeur de messagerie.'
				},
		spfCheck(dns),
		dkimCheck(dns),
		dmarcCheck(dns)
	];
}

const rank: Record<CheckStatus, number> = { ok: 0, info: 0, warning: 1, problem: 2 };

export const worstStatus = (checks: DomainCheck[]): CheckStatus =>
	checks.reduce<CheckStatus>((worst, c) => (rank[c.status] > rank[worst] ? c.status : worst), 'ok');
