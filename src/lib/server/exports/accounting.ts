import { inventoryWorkbook } from '#lib/server/services/register';
import { zipSync, strToU8 } from 'fflate';
import { journals, type Journal } from '#lib/domain/accounting';
import { toCsv } from '#lib/domain/csv';
import { fecFileName, toFec, type FecRow } from '#lib/domain/fec';
import { toDecimalString } from '#lib/domain/money';
import { incomeStatement, trialBalance } from '#lib/domain/reports';
import { db } from '../db';
import { getOrganization } from '../services/directory';
import { storage } from '../storage';
import { bankCsv } from './bank';
import { cashCsv } from './cash';

export async function ledgerRows(fiscalYearId: number): Promise<FecRow[]> {
	const [entries, accounts] = await Promise.all([
		db().journalEntry.findMany({
			where: { fiscalYearId },
			include: { lines: true },
			orderBy: { number: 'asc' }
		}),
		db().account.findMany()
	]);
	const labels = new Map(accounts.map((account) => [account.code, account.label]));
	return entries.flatMap((entry) =>
		entry.lines.map((line) => ({
			journal: entry.journal,
			journalLabel: journals[entry.journal as Journal] ?? entry.journal,
			number: String(entry.number),
			date: entry.date,
			accountCode: line.accountCode,
			accountLabel: labels.get(line.accountCode) ?? line.accountCode,
			auxCode: line.auxCode,
			auxLabel: line.auxCode ? line.auxLabel : '',
			pieceRef: entry.pieceRef,
			pieceDate: entry.pieceDate,
			label: entry.label,
			debitCents: line.debitCents,
			creditCents: line.creditCents,
			validDate: entry.createdAt.toISOString().slice(0, 10)
		}))
	);
}

const money = (cents: number) => toDecimalString(cents);

export function journalCsv(rows: FecRow[]) {
	return toCsv(
		[
			'Numéro',
			'Date',
			'Journal',
			'Compte',
			'Libellé du compte',
			'Tiers',
			'Pièce',
			'Libellé',
			'Débit',
			'Crédit'
		],
		rows.map((row) => [
			row.number,
			row.date,
			row.journal,
			row.accountCode,
			row.accountLabel,
			row.auxLabel,
			row.pieceRef,
			row.label,
			money(row.debitCents),
			money(row.creditCents)
		])
	);
}

export function generalLedgerCsv(rows: FecRow[]) {
	const sorted = [...rows].sort(
		(a, b) => a.accountCode.localeCompare(b.accountCode) || a.date.localeCompare(b.date)
	);
	let account = '';
	let balance = 0;
	return toCsv(
		['Compte', 'Libellé du compte', 'Date', 'Pièce', 'Libellé', 'Débit', 'Crédit', 'Solde'],
		sorted.map((row) => {
			if (row.accountCode !== account) {
				account = row.accountCode;
				balance = 0;
			}
			balance += row.debitCents - row.creditCents;
			return [
				row.accountCode,
				row.accountLabel,
				row.date,
				row.pieceRef,
				row.label,
				money(row.debitCents),
				money(row.creditCents),
				money(balance)
			];
		})
	);
}

export const trialBalanceCsv = (rows: FecRow[]) =>
	toCsv(
		['Compte', 'Libellé', 'Débit', 'Crédit', 'Solde'],
		trialBalance(rows).map((row) => [
			row.accountCode,
			row.accountLabel,
			money(row.debitCents),
			money(row.creditCents),
			money(row.debitCents - row.creditCents)
		])
	);

export function incomeStatementCsv(rows: FecRow[]) {
	const statement = incomeStatement(rows);
	const section = (name: string, list: typeof statement.income) =>
		list.map((row) => [name, row.accountCode, row.accountLabel, money(row.amountCents)]);
	return toCsv(
		['Type', 'Compte', 'Libellé', 'Montant'],
		[
			...section('Charge', statement.expenses),
			...section('Produit', statement.income),
			['Résultat provisoire', '', '', money(statement.resultCents)]
		]
	);
}

export async function attachmentsFor(from: string, to: string) {
	const attachments = await db().attachment.findMany({
		where: {
			OR: [
				{ purchase: { invoiceDate: { gte: from, lte: to }, cancelledAt: null } },
				{ salesDocument: { issueDate: { gte: from, lte: to } } },
				{ journalEntry: { date: { gte: from, lte: to } } }
			]
		},
		include: { purchase: true, salesDocument: true, journalEntry: true }
	});
	const files: Record<string, Uint8Array> = {};
	const missing: string[] = [];
	for (const attachment of attachments) {
		const number =
			attachment.purchase?.number ??
			attachment.salesDocument?.number ??
			attachment.journalEntry?.pieceRef ??
			'sans-numero';
		const name = `${number}_${attachment.id}_${attachment.fileName}`;
		try {
			files[`justificatifs/${name}`] = await storage().get(attachment.storageKey);
		} catch (error) {
			console.error(`Attached file ${attachment.storageKey} is missing`, error);
			missing.push(name);
		}
	}
	if (missing.length) {
		files['justificatifs-manquants.txt'] = strToU8(
			[
				'Ces justificatifs sont enregistrés dans l’application mais n’ont pas pu être lus dans le stockage :',
				...missing
			].join('\r\n')
		);
	}
	return files;
}

export async function accountantArchive(fiscalYearId: number) {
	const year = await db().fiscalYear.findUniqueOrThrow({ where: { id: fiscalYearId } });
	const organization = await getOrganization();
	const rows = await ledgerRows(fiscalYearId);
	const inventory = await inventoryWorkbook(Number(year.startDate.slice(0, 4)));
	const content = zipSync({
		[fecFileName(organization.siret, year.endDate)]: strToU8(toFec(rows)),
		'journal.csv': strToU8(journalCsv(rows)),
		'grand-livre.csv': strToU8(generalLedgerCsv(rows)),
		'balance.csv': strToU8(trialBalanceCsv(rows)),
		'compte-de-resultat-provisoire.csv': strToU8(incomeStatementCsv(rows)),
		'operations-bancaires.csv': strToU8(await bankCsv({ year: Number(year.endDate.slice(0, 4)) })),
		'livre-de-caisse.csv': strToU8(await cashCsv(year.startDate, year.endDate)),
		[`inventaire-des-immobilisations-${inventory.label}.xlsx`]: inventory.content,
		'LISEZMOI.txt': strToU8(
			[
				`${organization.name} - exercice ${year.label} (${year.startDate} au ${year.endDate})`,
				'Fichier des écritures : texte UTF-8, une ligne d’en-tête, colonnes séparées par des tabulations.',
				`Journaux : ${Object.entries(journals)
					.map(([code, label]) => `${code} = ${label}`)
					.join(', ')}.`,
				'Inventaire des immobilisations : classeur Excel avec les valeurs, les entrées et les sorties de l’exercice.',
				'Les justificatifs sont préfixés par le numéro de pièce.',
				'Les écritures ne couvrent que ce qui a été saisi : comparez avec les opérations bancaires.'
			].join('\r\n')
		),
		...(await attachmentsFor(year.startDate, year.endDate))
	});
	return { content, fileName: `export-${year.label}.zip`, rows };
}
