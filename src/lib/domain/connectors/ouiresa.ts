import { parseHundredths } from '../money';
import { paymentColumns, salesColumns, type ReceiptMethodCode } from '../sales-import';
import { joinCsv, readTable } from './csv-out';

export const ouiresaSystem = 'OuiRésa';

const modes: Record<string, { method: ReceiptMethodCode; detail: string }> = {
	Chèque: { method: 'CHEQUE', detail: '' },
	Espèce: { method: 'CASH', detail: '' },
	'Chèque vacances': { method: 'HOLIDAY_VOUCHER', detail: '' },
	'Chèque vacances Connect': { method: 'HOLIDAY_VOUCHER', detail: 'Connect' },
	'Compte client': { method: 'OTHER', detail: 'Compte client' },
	'CB au comptoir': { method: 'CARD', detail: 'Au comptoir' },
	'Virement bancaire': { method: 'TRANSFER', detail: '' },
	'CB en ligne': { method: 'CARD', detail: 'En ligne' },
	'Vente partenaire': { method: 'OTHER', detail: 'Vente partenaire' },
	Autre: { method: 'OTHER', detail: '' }
};

export interface Conversion {
	sales: string;
	payments: string;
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

export function convertOuiresa(files: {
	orders: string;
	invoices: string;
	payments: string;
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
	return { sales: joinCsv(lines), payments: joinCsv(payments), warnings };
}
