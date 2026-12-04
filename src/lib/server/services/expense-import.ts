import type { ImportedExpense } from '#lib/domain/expense-import';
import { db, type Tx } from '../db';
import { createPurchaseIn } from './purchases';

export const unknownSupplier = 'Fournisseur non renseigné';

export interface ImportChoices {
	categories: Record<string, number>;
	reimbursed: string[];
}

async function supplierId(tx: Tx, name: string, known: Map<string, number>) {
	const key = name.toLocaleLowerCase('fr');
	const existing = known.get(key);
	if (existing) return existing;
	const { id } = await tx.contact.create({ data: { name, kind: 'SUPPLIER' } });
	known.set(key, id);
	return id;
}

const fingerprint = (date: string, amountCents: number, label: string) =>
	JSON.stringify([date, amountCents, label]);

export function importExpenses(expenses: ImportedExpense[], choices: ImportChoices) {
	return db().$transaction(
		async (tx) => {
			const before = await tx.purchase.findMany({ where: { cancelledAt: null } });
			const done = new Set(before.map((p) => fingerprint(p.invoiceDate, p.amountCents, p.label)));
			const contacts = await tx.contact.findMany();
			const known = new Map(contacts.map((c) => [c.name.toLocaleLowerCase('fr'), c.id]));
			let created = 0;
			let skipped = 0;
			const sorted = [...expenses].sort((a, b) => a.invoiceDate.localeCompare(b.invoiceDate));
			for (const expense of sorted) {
				if (done.has(fingerprint(expense.invoiceDate, expense.amountCents, expense.label))) {
					skipped++;
					continue;
				}
				const reimbursed = choices.reimbursed.includes(expense.supplier);
				await createPurchaseIn(
					tx,
					{
						contactId: reimbursed
							? null
							: await supplierId(tx, expense.supplier || unknownSupplier, known),
						claimantName: reimbursed ? expense.supplier : '',
						label: expense.label,
						supplierRef: '',
						invoiceDate: expense.invoiceDate,
						dueDate: expense.dueDate,
						amountCents: expense.amountCents,
						categoryId: choices.categories[expense.group]!,
						needsReview: expense.needsReview
					},
					expense.paymentDate
						? { paymentDate: expense.paymentDate, paymentMethod: expense.paymentMethod! }
						: undefined
				);
				created++;
			}
			return { created, skipped };
		},
		{ timeout: 60000 }
	);
}
