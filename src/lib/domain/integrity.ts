import { addDays } from './dates';
import { totals } from './sales';

export interface CheckEntry {
	id: number;
	fiscalYearId: number;
	number: number;
	journal: string;
	date: string;
	sourceType: string;
	sourceId: number;
	reversesId: number | null;
	lines: { accountCode: string; debitCents: number; creditCents: number }[];
}

export interface CheckData {
	today: string;
	/** Payments recorded on expenses and invoices, with the entry that posts them */
	payments: { id: number; entryId: number | null }[];
	agreements: {
		id: number;
		endDate: string;
		amountCents: number;
		settledCents: number;
		cancelled: boolean;
	}[];
	years: { id: number; label: string; startDate: string; endDate: string }[];
	accountCodes: string[];
	entries: CheckEntry[];
	purchases: {
		id: number;
		amountCents: number;
		/** What the payments recorded here cover */
		paidCents: number;
		cancelled: boolean;
		matched: boolean;
		contactId?: number | null;
		supplierRef?: string;
		invoiceDate?: string;
	}[];
	sales: {
		id: number;
		kind: string;
		status: string;
		number: string | null;
		totalCents: number;
		discountBasisPoints: number;
		lines: { quantityHundredths: number; unitPriceCents: number }[];
		matched: boolean;
		external: boolean;
		sourceId: number | null;
		/** Money received, a customer's own credit apart */
		receivedCents: number;
		/** What the payments recorded here cover, for an invoice made here */
		paidCents: number;
	}[];
}

export interface Finding {
	code: string;
	severity: 'error' | 'warning';
	title: string;
	advice: string;
	count: number;
	/** Technical references only (numbers, identifiers): no name, label or amount of the association */
	refs: string[];
	fixes: { label: string; href: string }[];
}

export interface RefLink {
	text: string;
	href?: string;
}

const fixesOf: Record<string, Finding['fixes']> = {
	'cash-negative': [
		{ label: 'Voir la caisse', href: '/caisse' },
		{ label: 'Saisir les soldes d’ouverture', href: '/reglages/ouverture' }
	],
	'cash-waiting': [{ label: 'Expliquer la caisse', href: '/caisse/controles' }],
	'purchase-duplicate': [{ label: 'Voir les dépenses', href: '/depenses' }],
	'purchase-ledger': [{ label: 'Voir les dépenses', href: '/depenses' }],
	'invoice-ledger': [{ label: 'Voir les ventes', href: '/ventes' }],
	'sale-total': [{ label: 'Voir les ventes', href: '/ventes' }],
	'document-numbering': [{ label: 'Voir les ventes', href: '/ventes' }],
	'stale-match': [{ label: 'Traiter la banque', href: '/traiter/banque' }],
	'agreement-short': [{ label: 'Voir les conventions', href: '/conventions' }],
	'unknown-account': [{ label: 'Voir les comptes', href: '/reglages/comptes' }]
};

/** The page each reference points to, when it has one */
export function linkRef(ref: string): RefLink[] {
	const many = /^dépenses ([\d, ]+)$/.exec(ref);
	if (many) {
		return many[1]!
			.split(',')
			.map((id) => ({ text: `dépense ${id.trim()}`, href: `/depenses/${id.trim()}` }));
	}
	const single = /^(dépense|facture|devis|convention) (\d+)$/.exec(ref);
	if (single) {
		const base = { dépense: '/depenses', convention: '/conventions' }[single[1]!] ?? '/ventes';
		return [{ text: ref, href: `${base}/${single[2]}` }];
	}
	if (/^le \d{4}-\d{2}-\d{2}$/.test(ref)) return [{ text: ref, href: '/caisse' }];
	return [{ text: ref }];
}

/** Expenses that look entered twice: same supplier and amount, with the same invoice number or date */
export function duplicatePurchases(
	purchases: {
		id: number;
		amountCents: number;
		cancelled: boolean;
		contactId?: number | null;
		supplierRef?: string;
		invoiceDate?: string;
	}[]
) {
	const groups = new Map<string, number[]>();
	for (const p of purchases) {
		if (p.cancelled || !p.contactId) continue;
		const sign = p.supplierRef
			? `ref:${p.supplierRef.trim().toUpperCase()}`
			: `date:${p.invoiceDate}`;
		const key = `${p.contactId}|${p.amountCents}|${sign}`;
		groups.set(key, [...(groups.get(key) ?? []), p.id]);
	}
	return [...groups.values()].filter((ids) => ids.length > 1);
}

const shown = 15;
const suppliers = ['401', '404', '467'];

function finding(
	code: string,
	severity: Finding['severity'],
	title: string,
	advice: string,
	refs: string[]
): Finding[] {
	if (!refs.length) return [];
	return [
		{
			code,
			severity,
			title,
			advice,
			count: refs.length,
			refs: refs.slice(0, shown),
			fixes: fixesOf[code] ?? []
		}
	];
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

function netBySource(entries: CheckEntry[], type: string, accounts: (code: string) => boolean) {
	const net = new Map<number, number>();
	for (const entry of entries) {
		if (entry.sourceType !== type) continue;
		const cents = sum(
			entry.lines
				.filter((line) => accounts(line.accountCode))
				.map((line) => line.creditCents - line.debitCents)
		);
		net.set(entry.sourceId, (net.get(entry.sourceId) ?? 0) + cents);
	}
	return net;
}

export function checkIntegrity(data: CheckData): Finding[] {
	const year = (id: number) => data.years.find((y) => y.id === id)?.label ?? `#${id}`;
	const entryRef = (entry: CheckEntry) => `écriture ${year(entry.fiscalYearId)}-${entry.number}`;
	const byId = new Map(data.entries.map((entry) => [entry.id, entry]));
	const known = new Set(data.accountCodes);

	const unbalanced = data.entries.filter((entry) => {
		const debit = sum(entry.lines.map((line) => line.debitCents));
		const credit = sum(entry.lines.map((line) => line.creditCents));
		const negative = entry.lines.some((line) => line.debitCents < 0 || line.creditCents < 0);
		return entry.lines.length < 2 || debit !== credit || debit === 0 || negative;
	});

	const outsideYear = data.entries.filter((entry) => {
		const y = data.years.find((candidate) => candidate.id === entry.fiscalYearId);
		return !y || entry.date < y.startDate || entry.date > y.endDate;
	});

	const gaps = data.years.flatMap((y) => {
		const numbers = new Set(
			data.entries.filter((e) => e.fiscalYearId === y.id).map((e) => e.number)
		);
		const missing = Array.from({ length: Math.max(0, ...numbers) }, (_, i) => i + 1).filter(
			(n) => !numbers.has(n)
		);
		return missing.map((n) => `exercice ${y.label}, numéro ${n}`);
	});

	const unknownAccounts = [
		...new Set(
			data.entries.flatMap((entry) =>
				entry.lines.filter((line) => !known.has(line.accountCode)).map((line) => line.accountCode)
			)
		)
	];

	const badReversals = data.entries.filter((entry) => {
		const original = entry.reversesId === null ? undefined : byId.get(entry.reversesId);
		if (entry.reversesId === null) return false;
		if (!original) return true;
		const signature = (lines: CheckEntry['lines'], swap: boolean) =>
			lines
				.map(
					(l) =>
						`${l.accountCode}:${swap ? l.creditCents : l.debitCents}:${swap ? l.debitCents : l.creditCents}`
				)
				.sort()
				.join('|');
		return signature(entry.lines, false) !== signature(original.lines, true);
	});

	const purchaseIds = new Set(data.purchases.map((p) => p.id));
	const saleIds = new Set(data.sales.map((s) => s.id));
	const orphans = data.entries.filter(
		(entry) =>
			(entry.sourceType === 'PURCHASE' && !purchaseIds.has(entry.sourceId)) ||
			(entry.sourceType === 'SALE' && !saleIds.has(entry.sourceId))
	);

	const owed = netBySource(data.entries, 'PURCHASE', (code) =>
		suppliers.some((prefix) => code.startsWith(prefix))
	);
	const wrongPurchases = data.purchases.filter((purchase) => {
		const expected = purchase.cancelled ? 0 : purchase.amountCents - purchase.paidCents;
		return (owed.get(purchase.id) ?? 0) !== expected;
	});

	const receivable = netBySource(data.entries, 'SALE', (code) => code.startsWith('411'));
	const owedOn = (id: number) => -(receivable.get(id) ?? 0);
	const wrongInvoices = data.sales.filter((sale) => {
		// An outside order is checked together with the invoices and credit notes it received
		if (sale.external) {
			if (sale.kind !== 'ORDER') return false;
			const billed = data.sales.filter((other) => other.external && other.sourceId === sale.id);
			const expected =
				billed.reduce(
					(sum, d) => sum + (d.kind === 'CREDIT_NOTE' ? -d.totalCents : d.totalCents),
					0
				) - sale.receivedCents;
			return billed.reduce((sum, d) => sum + owedOn(d.id), owedOn(sale.id)) !== expected;
		}
		if (sale.kind !== 'INVOICE' || !['ISSUED', 'PAID'].includes(sale.status)) return false;
		return owedOn(sale.id) !== sale.totalCents - sale.paidCents;
	});

	const wrongTotals = data.sales.filter(
		(sale) => totals(sale.lines, sale.discountBasisPoints).totalCents !== sale.totalCents
	);

	const numberGaps = new Map<string, number[]>();
	for (const sale of data.sales) {
		const match = /^([A-Z]*)(\d{4})-(\d+)$/.exec(sale.number ?? '');
		if (!match) continue;
		const key = `${sale.kind} ${match[2]}`;
		numberGaps.set(key, [...(numberGaps.get(key) ?? []), Number(match[3])]);
	}
	const missingNumbers = [...numberGaps].flatMap(([key, numbers]) => {
		const present = new Set(numbers);
		const low = Math.min(...numbers);
		const missing = Array.from(
			{ length: Math.max(...numbers) - low + 1 },
			(_, i) => low + i
		).filter((n) => !present.has(n));
		return missing.map((n) => `${key}, numéro ${n}`);
	});

	const staleMatches = [
		...data.purchases
			.filter((p) => p.matched && p.paidCents === 0 && !p.cancelled)
			.map((p) => `dépense ${p.id}`),
		...data.sales
			.filter((s) => s.matched && s.kind === 'INVOICE' && s.paidCents === 0)
			.map((s) => `facture ${s.id}`)
	];

	const reversed = new Set(
		data.entries.flatMap((e) => (e.reversesId === null ? [] : [e.reversesId]))
	);
	const brokenPayments = data.payments.filter(
		(p) => p.entryId !== null && (!byId.has(p.entryId) || reversed.has(p.entryId))
	);

	// The cash account must never hold less than nothing, whatever the day
	const cashLines = data.entries
		// The balance brought forward repeats the movements of the years before
		.filter((entry) => entry.sourceType !== 'CARRYFORWARD')
		.map((entry) => ({
			entry,
			cents: sum(
				entry.lines.filter((l) => l.accountCode === '53').map((l) => l.debitCents - l.creditCents)
			)
		}))
		.filter((x) => x.cents !== 0)
		.sort((a, b) => a.entry.date.localeCompare(b.entry.date) || a.entry.id - b.entry.id);
	let running = 0;
	const negativeCash = new Set<string>();
	for (const { entry, cents } of cashLines) {
		running += cents;
		if (running < 0) negativeCash.add(entry.date);
	}

	// Cash that waited on 471 for too long: nobody tied it to an invoice or an expense
	const waitingCash = data.entries.filter(
		(entry) =>
			entry.sourceType === 'OPERATION' &&
			entry.reversesId === null &&
			!reversed.has(entry.id) &&
			entry.date < addDays(data.today, -90) &&
			entry.lines.some((l) => l.accountCode === '471') &&
			entry.lines.some((l) => l.accountCode === '53')
	);

	const shortAgreements = data.agreements.filter(
		(a) =>
			!a.cancelled &&
			a.amountCents > 0 &&
			a.endDate &&
			a.endDate < data.today &&
			a.settledCents < a.amountCents / 2
	);

	return [
		...finding(
			'payment-entry',
			'error',
			'Paiements dont l’écriture est introuvable ou annulée',
			'Le paiement est enregistré sur la pièce mais son écriture a disparu ou a été contre-passée.',
			brokenPayments.map((p) => `paiement ${p.id}`)
		),
		...finding(
			'cash-negative',
			'warning',
			'Caisse négative',
			'La caisse ne peut pas contenir moins que zéro. Causes fréquentes : le solde de caisse au 1er janvier n’est pas saisi, ou des espèces ont été versées en banque avant d’avoir été encaissées dans l’application. Comptez la caisse pour le constater.',
			[...negativeCash].sort().map((date) => `le ${date}`)
		),
		...finding(
			'cash-waiting',
			'warning',
			'Espèces en attente depuis plus de 90 jours',
			'Ces mouvements de caisse n’ont pas été rattachés à une facture ou à une dépense.',
			waitingCash.map(entryRef)
		),
		...finding(
			'agreement-short',
			'warning',
			'Conventions terminées dont moins de la moitié est reçue ou versée',
			'Vérifiez que les opérations bancaires sont rattachées, ou que le solde est bien attendu.',
			shortAgreements.map((a) => `convention ${a.id}`)
		),
		...finding(
			'purchase-duplicate',
			'warning',
			'Dépenses qui semblent saisies en double',
			'Même fournisseur, même montant et même numéro de facture (ou même date). Annulez l’une des deux si c’est un doublon.',
			duplicatePurchases(data.purchases).map((ids) => `dépenses ${ids.join(', ')}`)
		),
		...finding(
			'entry-unbalanced',
			'error',
			'Écritures déséquilibrées',
			'Le total des débits ne correspond pas à celui des crédits. Les comptes et exports sont faux.',
			unbalanced.map(entryRef)
		),
		...finding(
			'reversal-mismatch',
			'error',
			'Annulations qui ne reprennent pas l’écriture d’origine',
			'Une écriture d’annulation devrait être exactement l’inverse de l’écriture annulée.',
			badReversals.map(entryRef)
		),
		...finding(
			'purchase-ledger',
			'error',
			'Dépenses dont la comptabilité ne correspond pas à l’état de paiement',
			'Le solde fournisseur de ces dépenses ne correspond pas à « payée » ou « à payer ».',
			wrongPurchases.map((p) => `dépense ${p.id}`)
		),
		...finding(
			'invoice-ledger',
			'error',
			'Factures dont la comptabilité ne correspond pas à l’état de paiement',
			'Le solde client de ces factures ne correspond pas à « payée » ou « à encaisser ».',
			wrongInvoices.map((s) => `facture ${s.id}`)
		),
		...finding(
			'sale-total',
			'error',
			'Totaux de devis ou factures qui ne correspondent pas aux lignes',
			'Le total enregistré diffère du calcul à partir des lignes et de la remise.',
			wrongTotals.map((s) => `${s.kind === 'QUOTE' ? 'devis' : 'facture'} ${s.id}`)
		),
		...finding(
			'orphan-entry',
			'error',
			'Écritures liées à une pièce qui n’existe plus',
			'La dépense ou la vente d’origine est introuvable.',
			orphans.map(entryRef)
		),
		...finding(
			'entry-date',
			'error',
			'Écritures hors de leur exercice',
			'La date de l’écriture n’appartient pas à l’exercice dans lequel elle est rangée.',
			outsideYear.map(entryRef)
		),
		...finding(
			'unknown-account',
			'error',
			'Comptes utilisés mais absents du plan comptable',
			'Ces comptes figurent dans des écritures sans exister dans la liste des comptes.',
			unknownAccounts.map((code) => `compte ${code}`)
		),
		...finding(
			'stale-match',
			'warning',
			'Rapprochements bancaires sur des pièces non payées',
			'Une opération bancaire est rapprochée d’une pièce qui n’est pas marquée payée.',
			staleMatches
		),
		...finding(
			'entry-numbering',
			'warning',
			'Trous dans la numérotation des écritures',
			'Une numérotation continue est attendue sur chaque exercice.',
			gaps
		),
		...finding(
			'document-numbering',
			'warning',
			'Trous dans la numérotation des devis ou factures',
			'La numérotation des documents émis doit être continue (un trou est normal si la suite a été réglée à la main).',
			missingNumbers
		)
	];
}

export interface ReportMeta {
	version: string;
	database: string;
	node: string;
	date: string;
	entries: number;
}

export function formatReport(findings: Finding[], meta: ReportMeta, note = '') {
	const lines = [
		'Rapport de contrôle des données',
		'',
		`Application : ${meta.version}`,
		`Base de données : ${meta.database}`,
		`Node : ${meta.node}`,
		`Date : ${meta.date}`,
		`Écritures contrôlées : ${meta.entries}`,
		''
	];
	if (note.trim()) lines.push('Message de l’utilisateur :', note.trim(), '');
	if (!findings.length) lines.push('Aucune anomalie détectée.');
	for (const f of findings) {
		lines.push(
			`[${f.severity === 'error' ? 'ERREUR' : 'ATTENTION'}] ${f.code} : ${f.title} (${f.count})`,
			...f.refs.map((ref) => `  - ${ref}`),
			...(f.count > f.refs.length ? [`  … et ${f.count - f.refs.length} autre(s)`] : []),
			''
		);
	}
	lines.push(
		'Ce rapport ne contient ni nom, ni libellé, ni montant : seulement des numéros techniques.'
	);
	return lines.join('\n');
}
