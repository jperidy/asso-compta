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

const euros = (value: number) => (value / 100).toFixed(2).replace('.', ',');

// OuiRésa gives the same file name to several exports: only the header tells them apart
function detailTable(content: string) {
	const table = readTable(content);
	const columns = [
		'N° Facture',
		'N° Commande',
		'Date facture',
		'Produits',
		'Compte',
		'Libellé',
		'Total TTC',
		'Total TVA'
	];
	if (columns.some((name) => !table.names.includes(name))) {
		throw new Error(
			'Ce fichier n’est pas l’export « Produits vendus détails (CSV) » d’OuiRésa. Plusieurs exports différents s’appellent chiffre_affaires_….csv.'
		);
	}
	const [invoice, order, date, product, account, label, total, vat] = columns.map(table.at) as [
		number,
		number,
		number,
		number,
		number,
		number,
		number,
		number
	];
	return { rows: table.rows, at: { invoice, order, date, product, account, label, total, vat } };
}

/** The products sold: for each invoice, its order, its date and what it credits per account */
function billing(content: string, warnings: string[]) {
	const { rows, at } = detailTable(content);
	const found = new Map<string, { order: string; date: string; lines: Map<string, number> }>();
	let sum = 0;
	let announced: number | undefined;
	let vatCents = 0;
	let advances = 0;
	for (const raw of rows) {
		const row = pad(raw, Math.max(...Object.values(at)) + 1);
		const reference = row[at.invoice]!.trim();
		const code = row[at.account]!.trim();
		const value = cents(row[at.total]!);
		if (!reference) {
			if (code === 'TOTAUX') announced = value;
			continue;
		}
		sum += value;
		vatCents += cents(row[at.vat]!);
		// A deposit has no product: OuiRésa lists it as a plain « Vente » on its default account
		const deposit =
			code === '70100000' && !row[at.product]!.trim() && row[at.label]!.trim() === 'Vente';
		if (deposit) advances += 1;
		const kept = deposit || code.startsWith('419') ? '4191' : code;
		const entry = found.get(reference) ?? {
			order: row[at.order]!.trim(),
			date: row[at.date]!.trim().slice(0, 10),
			lines: new Map<string, number>()
		};
		entry.lines.set(kept, (entry.lines.get(kept) ?? 0) + value);
		found.set(reference, entry);
	}
	if (announced !== undefined && announced !== sum) {
		warnings.push(
			`Produits vendus : la ligne TOTAUX annonce ${euros(announced)} €, les lignes font ${euros(sum)} €.`
		);
	}
	if (advances) {
		warnings.push(
			`${advances} lignes d’acompte (« Vente » sans produit sur le compte 70100000) comptées en avances reçues, et non en produit.`
		);
	}
	if (vatCents) {
		warnings.push(
			`De la TVA est saisie dans OuiRésa (${euros(vatCents)} €) : elle est comptée en produit. Corrigez le taux dans OuiRésa.`
		);
	}
	const byOrder = new Map<string, string[]>();
	const lines: string[][] = [invoiceColumns.map(String)];
	for (const [reference, entry] of found) {
		byOrder.set(entry.order, [...(byOrder.get(entry.order) ?? []), reference]);
		for (const [code, value] of entry.lines) {
			lines.push([reference, entry.order, entry.date, code, euros(value)]);
		}
	}
	return { byOrder, invoiceLines: joinCsv(lines) };
}

export function convertOuiresa(files: {
	orders: string;
	details: string;
	payments: string;
}): Conversion {
	const warnings: string[] = [];
	const { byOrder, invoiceLines } = billing(files.details, warnings);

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
			(byOrder.get(reference) ?? []).join(' ')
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
	const withoutOrder = [...byOrder.keys()].filter((reference) => !sums.has(reference));
	if (withoutOrder.length) {
		warnings.push(
			`${withoutOrder.length} commandes des factures sont absentes du fichier des commandes : ${withoutOrder.slice(0, 5).join(', ')}.`
		);
	}
	return { sales: joinCsv(lines), payments: joinCsv(payments), invoiceLines, warnings };
}
