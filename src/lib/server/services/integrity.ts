import { paidOf } from '#lib/domain/payments';
import { checkIntegrity, formatReport, type CheckData } from '#lib/domain/integrity';
import { today } from '#lib/domain/dates';
import { isMysql, db } from '../db';
import { readConfig } from '../config';
import { BusinessError } from '../errors';
import { sendMail } from './mail';
import pkg from '../../../../package.json' with { type: 'json' };

async function load(): Promise<CheckData> {
	const [years, accounts, entries, purchases, sales, payments, agreements, received] =
		await Promise.all([
			db().fiscalYear.findMany(),
			db().account.findMany({ select: { code: true } }),
			db().journalEntry.findMany({
				select: {
					id: true,
					fiscalYearId: true,
					number: true,
					journal: true,
					date: true,
					sourceType: true,
					sourceId: true,
					reversesId: true,
					lines: { select: { accountCode: true, debitCents: true, creditCents: true } }
				}
			}),
			db().purchase.findMany({
				select: {
					id: true,
					amountCents: true,
					contactId: true,
					supplierRef: true,
					invoiceDate: true,
					invoicePayments: { select: { amountCents: true } },
					cancelledAt: true,
					bankMatches: { select: { id: true } }
				}
			}),
			db().salesDocument.findMany({
				select: {
					id: true,
					kind: true,
					status: true,
					number: true,
					totalCents: true,
					discountBasisPoints: true,
					lines: { select: { quantityHundredths: true, unitPriceCents: true } },
					externalSystem: true,
					sourceId: true,
					invoicePayments: { select: { amountCents: true } },
					bankMatches: { select: { id: true } }
				}
			}),
			db().invoicePayment.findMany({
				where: { OR: [{ purchaseId: null }, { purchase: { cancelledAt: null } }] },
				select: { id: true, entryId: true }
			}),
			db().agreement.findMany({
				select: {
					id: true,
					endDate: true,
					amountCents: true,
					cancelledAt: true,
					transactions: { select: { amountCents: true } }
				}
			}),
			// Read apart: filtered inside the sales, Prisma cannot split the list of ids and SQLite refuses it
			db().salesPayment.findMany({
				where: { method: { not: 'CUSTOMER_CREDIT' }, documentId: { not: null } },
				select: { documentId: true, amountCents: true }
			})
		]);
	const receivedByDocument = new Map<number, number>();
	for (const { documentId, amountCents } of received) {
		receivedByDocument.set(documentId!, (receivedByDocument.get(documentId!) ?? 0) + amountCents);
	}
	return {
		today: today(),
		payments,
		agreements: agreements.map((a) => ({
			id: a.id,
			endDate: a.endDate,
			amountCents: a.amountCents,
			cancelled: a.cancelledAt !== null,
			settledCents: a.transactions.reduce((sum, t) => sum + Math.abs(t.amountCents), 0)
		})),
		years,
		accountCodes: accounts.map((a) => a.code),
		entries,
		purchases: purchases.map((p) => ({
			id: p.id,
			amountCents: p.amountCents,
			contactId: p.contactId,
			supplierRef: p.supplierRef,
			invoiceDate: p.invoiceDate,
			paidCents: paidOf(p.invoicePayments),
			cancelled: p.cancelledAt !== null,
			matched: p.bankMatches.length > 0
		})),
		sales: sales.map(({ bankMatches, externalSystem, invoicePayments, ...sale }) => ({
			...sale,
			matched: bankMatches.length > 0,
			paidCents: paidOf(invoicePayments),
			external: externalSystem !== '',
			receivedCents: receivedByDocument.get(sale.id) ?? 0
		}))
	};
}

export async function integrityReport(note = '') {
	const data = await load();
	const findings = checkIntegrity(data);
	const text = formatReport(
		findings,
		{
			version: pkg.version,
			database: isMysql() ? 'MySQL/MariaDB' : 'SQLite',
			node: process.version,
			date: today(),
			entries: data.entries.length
		},
		note
	);
	return { findings, text, errors: findings.filter((f) => f.severity === 'error').length };
}

export const maintainerEmail = () => readConfig().maintainerEmail;

export async function sendIntegrityReport(note: string) {
	const to = maintainerEmail();
	if (!to) throw new BusinessError('Aucune adresse de mainteneur n’est configurée.');
	const { text } = await integrityReport(note);
	await sendMail(to, 'Rapport de contrôle des données', text);
}
