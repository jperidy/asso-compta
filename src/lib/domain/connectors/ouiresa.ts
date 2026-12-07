import { parseHundredths } from '../money';
import {
	invoiceColumns,
	paymentColumns,
	salesColumns,
	type ReceiptMethodCode
} from '../sales-import';
import { joinCsv, readTable } from './csv-out';

export const ouiresaSystem = 'OuiRésa';

const modes: Record<string, { method: ReceiptMethodCode; detail: string }> = {
	Chèque: { method: 'CHEQUE', detail: '' },
	Espèce: { method: 'CASH', detail: '' },
	'Chèque vacances': { method: 'HOLIDAY_VOUCHER', detail: '' },
	'Chèque vacances Connect': { method: 'HOLIDAY_VOUCHER', detail: 'Connect' },
	'Compte client': { method: 'CUSTOMER_CREDIT', detail: '' },
	'CB au comptoir': { method: 'CARD', detail: 'Au comptoir' },
	'Virement bancaire': { method: 'TRANSFER', detail: '' },
	'CB en ligne': { method: 'CARD', detail: 'En ligne' },
	'Vente partenaire': { method: 'OTHER', detail: 'Vente partenaire' },
	Autre: { method: 'OTHER', detail: '' }
};

export interface Conversion {
	sales: string;
	payments: string;
	/** Empty when the tool gives no invoice amounts */
	invoiceLines: string;
	warnings: string[];
}

const cents = (value: string) => parseHundredths(value.trim()) ?? 0;
const pad = (row: string[], length: number) =>
	[...row, ...Array(Math.max(0, length - row.length)).fill('')] as string[];

function invoicesByOrder(content: string) {
	const { rows, at } = readTable(content);
	const invoice = at('N° Facture');
	const order = at('N° Commande');
	const found = new Map<string, string[]>();
	for (const row of rows) {
		if (row[invoice]?.trim() === 'Total') continue;
		const reference = row[order]?.trim();
		if (!reference) continue;
		found.set(reference, [...(found.get(reference) ?? []), row[invoice]!.trim()]);
	}
	return found;
}

const euros = (value: number) => (value / 100).toFixed(2).replace('.', ',');

/** The sales journal: for each invoice, what it owes the client account and what it credits */
function billing(content: string, invoices: Map<string, string[]>, warnings: string[]) {
	const orderOf = new Map(
		[...invoices].flatMap(([order, refs]) => refs.map((ref) => [ref, order] as const))
	);
	const { rows, at } = readTable(content);
	const [date, account, invoice, amount, side] = [
		'Date',
		'N° de compte',
		'N° Facture',
		'Montant',
		'Sens'
	].map((name) => at(name)) as [number, number, number, number, number];
	const found = new Map<
		string,
		{ date: string; client: number; vat: number; lines: Map<string, number> }
	>();
	for (const row of rows) {
		const reference = row[invoice]?.trim();
		if (!reference || reference === 'Total') continue;
		const value = cents(row[amount]!) * (row[side]!.trim() === 'C' ? 1 : -1);
		const entry = found.get(reference) ?? {
			date: row[date]!.trim(),
			client: 0,
			vat: 0,
			lines: new Map<string, number>()
		};
		const code = row[account]!.trim();
		if (code.startsWith('411')) entry.client -= value;
		else if (code.startsWith('445')) entry.vat += value;
		else {
			const kept = code.startsWith('419') ? '4191' : code;
			entry.lines.set(kept, (entry.lines.get(kept) ?? 0) + value);
		}
		found.set(reference, entry);
	}
	// An entry with the client side only says how much, not for what: the largest account of the order
	const mainAccount = (order: string) => {
		const sums = new Map<string, number>();
		for (const reference of invoices.get(order) ?? []) {
			for (const [code, value] of found.get(reference)?.lines ?? []) {
				sums.set(code, (sums.get(code) ?? 0) + Math.abs(value));
			}
		}
		return [...sums].sort((a, b) => b[1] - a[1])[0]?.[0];
	};
	const guessed: string[] = [];
	for (const [reference, entry] of found) {
		const order = orderOf.get(reference);
		const code = order && !entry.lines.size && !entry.vat ? mainAccount(order) : undefined;
		if (!code || !entry.client) continue;
		entry.lines.set(code, entry.client);
		guessed.push(reference);
	}
	if (guessed.length) {
		warnings.push(
			`${guessed.length} factures sans produit dans le journal des ventes, comptées sur le compte principal de leur commande : ${guessed.slice(0, 5).join(', ')}.`
		);
	}
	const lines: string[][] = [invoiceColumns.map(String)];
	const broken: string[] = [];
	const orphans: string[] = [];
	let vatCents = 0;
	for (const [reference, entry] of found) {
		const total = [...entry.lines.values()].reduce((sum, value) => sum + value, entry.vat);
		const order = orderOf.get(reference);
		if (total !== entry.client) {
			broken.push(reference);
			continue;
		}
		if (!order) {
			orphans.push(reference);
			continue;
		}
		if (entry.vat) {
			// No VAT for these associations: it stays in the revenue of the same invoice
			const main = [...entry.lines].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
			if (main) entry.lines.set(main[0], main[1] + entry.vat);
			vatCents += entry.vat;
		}
		for (const [code, value] of entry.lines) {
			lines.push([reference, order, entry.date, code, euros(value)]);
		}
	}
	if (broken.length) {
		warnings.push(
			`${broken.length} factures dont l’écriture du journal des ventes est incomplète, non reprises : ${broken.slice(0, 5).join(', ')}.`
		);
	}
	if (orphans.length) {
		warnings.push(
			`${orphans.length} factures du journal des ventes sans commande connue : ${orphans.slice(0, 5).join(', ')}.`
		);
	}
	if (vatCents) {
		warnings.push(
			`De la TVA est saisie dans OuiRésa (${euros(vatCents)} €) : elle est comptée en produit. Corrigez le taux dans OuiRésa.`
		);
	}
	return joinCsv(lines);
}

export function convertOuiresa(files: {
	orders: string;
	invoices: string;
	payments: string;
	journal?: string;
}): Conversion {
	const warnings: string[] = [];
	const invoices = files.invoices.trim()
		? invoicesByOrder(files.invoices)
		: new Map<string, string[]>();

	const table = readTable(files.orders);
	const col = (name: string) => table.at(name);
	const ref = col('Référence commande');
	const date = col('Date de commande');
	const company = col('Société');
	const surname = col('Nom du client');
	const forename = col('Prénom du client');
	const email = col('Email du client');
	const product = col('Nom du produit');
	const quantity = col('Quantité du produit');
	const type = col('Type du produit');
	const account = col('Code comptable du produit');
	const start = col('Date de début du produit');
	const end = col('Date de fin du produit');
	const price = col('Prix du produit TTC unitaire');
	const total = col('Prix total de la commande TTC');
	const remaining = col('Reste à payer de la commande');

	const lines: string[][] = [salesColumns.map(String)];
	const sums = new Map<string, { lines: number; total: number; remaining: number }>();
	for (const raw of table.rows) {
		const row = pad(raw, table.names.length);
		const reference = row[ref]!.trim();
		const customer = row[company]!.trim() || `${row[surname]} ${row[forename]}`.trim();
		const line = cents(row[quantity]! || '1') * cents(row[price]!);
		const known = sums.get(reference) ?? {
			lines: 0,
			total: cents(row[total]!),
			remaining: cents(row[remaining]!)
		};
		known.lines += Math.round(line / 100);
		sums.set(reference, known);
		lines.push([
			reference,
			row[date]!.trim(),
			customer,
			row[email]!.trim(),
			row[product]!.trim(),
			row[quantity]!.trim(),
			row[price]!.trim(),
			row[account]!.trim(),
			row[type]!.trim(),
			row[start]!.trim(),
			row[end]!.trim(),
			(invoices.get(reference) ?? []).join(' ')
		]);
	}

	const paid = readTable(files.payments);
	const invoiceAt = paid.at('Facture');
	const orderAt = paid.at('Commande');
	const dateAt = paid.at('Date de règlement');
	const modeAt = Object.keys(modes).map((name) => ({
		name,
		index: paid.names.findIndex((n) => n === name)
	}));
	const found = modeAt.filter((mode) => mode.index >= 0);
	if (!found.length)
		throw new Error('Aucune colonne de mode de paiement reconnue dans les paiements.');
	const payments: string[][] = [paymentColumns.map(String)];
	const bySale = new Map<string, number>();
	const byMode = new Map<string, number>();
	let totalRow: string[] | undefined;
	for (const raw of paid.rows) {
		const row = pad(raw, paid.names.length);
		if (row[0]!.trim() === 'Total') {
			totalRow = row;
			continue;
		}
		for (const { name, index } of found) {
			const amount = row[index]!.trim();
			if (!amount) continue;
			const reference = row[orderAt]!.trim();
			payments.push([
				reference,
				row[invoiceAt]!.trim(),
				row[dateAt]!.trim(),
				modes[name]!.method,
				modes[name]!.detail,
				amount,
				''
			]);
			bySale.set(reference, (bySale.get(reference) ?? 0) + cents(amount));
			byMode.set(name, (byMode.get(name) ?? 0) + cents(amount));
		}
	}

	if (totalRow) {
		for (const { name, index } of found) {
			const expected = cents(totalRow[index]!);
			if (expected !== (byMode.get(name) ?? 0)) {
				warnings.push(
					`Paiements « ${name} » : la ligne Total annonce ${expected / 100} €, les lignes font ${(byMode.get(name) ?? 0) / 100} €.`
				);
			}
		}
	}
	const badLines = [...sums]
		.filter(([, sum]) => sum.lines !== sum.total)
		.map(([reference]) => reference);
	if (badLines.length) {
		warnings.push(
			`${badLines.length} commandes dont les lignes ne font pas le total annoncé : ${badLines.slice(0, 5).join(', ')}.`
		);
	}
	const unsettled = [...sums]
		.filter(([reference, sum]) => (bySale.get(reference) ?? 0) !== sum.total - sum.remaining)
		.map(([reference]) => reference);
	if (unsettled.length) {
		warnings.push(
			`${unsettled.length} commandes dont les paiements ne correspondent pas à « total moins reste à payer » : ${unsettled.slice(0, 5).join(', ')}.`
		);
	}
	const withoutOrder = [...invoices.keys()].filter((reference) => !sums.has(reference));
	if (withoutOrder.length) {
		warnings.push(
			`${withoutOrder.length} commandes des factures sont absentes du fichier des commandes : ${withoutOrder.slice(0, 5).join(', ')}.`
		);
	}
	const invoiceLines = files.journal?.trim() ? billing(files.journal, invoices, warnings) : '';
	return { sales: joinCsv(lines), payments: joinCsv(payments), invoiceLines, warnings };
}
