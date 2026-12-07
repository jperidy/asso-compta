import { z } from 'zod';
import { connectors } from '#lib/domain/connectors';
import { decodeText } from '#lib/domain/csv';
import { parseSalesExchange, suggestAccount, summarise } from '#lib/domain/sales-import';
import { BusinessError } from '#lib/server/errors';
import { action, files, parse, text } from '#lib/server/forms';
import {
	alreadyImported,
	importSales,
	lastImports,
	revenueAccounts,
	savedAccounts
} from '#lib/server/services/sales-import';

export const load = async ({ url }) => {
	const described = connectors.map(({ id, label, system, kind, description, steps, files }) => ({
		id,
		label,
		system,
		kind,
		description,
		steps,
		files
	}));
	// Tools of the list first: the open format is the fallback
	described.sort((a, b) => Number(a.kind === 'format') - Number(b.kind === 'format'));
	return {
		accounts: await revenueAccounts(),
		connectors: described,
		selected: described.find((c) => c.id === url.searchParams.get('outil')),
		imports: (await lastImports()).map(
			({ id, system, importedAt, documentCount, paymentCount }) => ({
				id,
				system,
				date: importedAt.toISOString().slice(0, 10),
				documentCount,
				paymentCount
			})
		)
	};
};

const read = async (data: FormData, name: string) => {
	const [file] = files(data, name);
	return file ? decodeText(new Uint8Array(await file.arrayBuffer())) : '';
};

function analyse(salesContent: string, paymentsContent: string, invoicesContent: string) {
	try {
		return parseSalesExchange(salesContent, paymentsContent, invoicesContent);
	} catch (error) {
		throw new BusinessError((error as Error).message);
	}
}

const system = z.string().trim().min(1, 'Indiquez le nom de l’outil de vente.').max(100);

const content = z.string().max(8_000_000);

// These fields are hidden: an error under them would never be seen
function analysed(data: FormData) {
	try {
		return parse(
			{
				system,
				salesContent: content.min(1),
				paymentsContent: content,
				invoicesContent: content,
				fileNames: text
			},
			data
		);
	} catch (error) {
		if (!(error instanceof z.ZodError)) throw error;
		const fields = error.issues.map((issue) => String(issue.path[0])).join(', ');
		throw new BusinessError(
			`L’analyse reçue est incomplète (${fields}). Rechargez la page, puis analysez à nouveau les fichiers.`
		);
	}
}

export const actions = {
	analyse: action(async (data) => {
		const connector = connectors.find((item) => item.id === data.get('connector'));
		if (!connector) throw new BusinessError('Choisissez l’outil de vente.');
		const name = connector.system || parse({ system }, data).system;
		const contents: Record<string, string> = {};
		for (const file of connector.files) {
			contents[file.key] = await read(data, `${connector.id}-${file.key}`);
			if (file.required && !contents[file.key]) {
				throw new BusinessError(`Choisissez le fichier « ${file.label} ».`);
			}
		}
		let converted;
		try {
			converted = connector.convert(contents);
		} catch (error) {
			throw new BusinessError((error as Error).message);
		}
		const exchange = analyse(converted.sales, converted.payments, converted.invoiceLines);
		if (!exchange.sales.length) throw new BusinessError('Le fichier ne contient aucune commande.');
		const summary = summarise(exchange);
		const chart = new Set((await revenueAccounts()).map((account) => account.code));
		const saved = await savedAccounts(name);
		return {
			preview: {
				system: name,
				salesContent: converted.sales,
				paymentsContent: converted.payments,
				invoicesContent: converted.invoiceLines,
				invoiceCount: summary.invoiceCount,
				invoicedCents: summary.invoicedCents,
				salesCount: exchange.sales.length,
				paymentsCount: exchange.payments.length,
				salesCents: summary.salesCents,
				paymentsCents: summary.paymentsCents,
				alreadyImported: await alreadyImported(
					name,
					exchange.sales.map((sale) => sale.reference)
				),
				unpaid: summary.unpaid.length,
				creditsCents: summary.creditsCents,
				overpaid: summary.overpaid.map((sale) => sale.reference).slice(0, 20),
				orphans: summary.orphanPayments.length,
				methods: summary.methods,
				warnings: converted.warnings,
				rejected: exchange.rejected.slice(0, 30),
				rejectedCount: exchange.rejected.length,
				accounts: summary.accounts.map((use) => ({
					...use,
					suggestion: saved.get(use.code) ?? suggestAccount(use.code, chart)
				})),
				fileNames: connector.files
					.map((file) => files(data, `${connector.id}-${file.key}`)[0]?.name)
					.filter(Boolean)
					.join(', ')
			}
		};
	}),
	confirm: action(async (data) => {
		const input = analysed(data);
		const exchange = analyse(input.salesContent, input.paymentsContent, input.invoicesContent);
		const accounts: Record<string, string> = {};
		for (const [index, code] of data.getAll('code').entries()) {
			accounts[String(code)] = String(data.get(`account-${index}`) ?? '');
		}
		const result = await importSales(
			exchange.sales,
			exchange.payments,
			{ system: input.system, fileNames: input.fileNames, accounts },
			exchange.invoices
		);
		return {
			done: `${result.created} ventes reprises (${result.skipped} déjà présentes), ${result.invoicesAdded} factures et avoirs ajoutés, ${result.paymentsAdded} paiements ajoutés (${result.paymentsSkipped} déjà présents).`
		};
	})
};
