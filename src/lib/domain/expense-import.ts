import { parseCsvRecords } from './csv';
import { isIsoDate } from './dates';
import { parseHundredths } from './money';

export interface ImportedExpense {
	line: string;
	invoiceDate: string;
	amountCents: number;
	supplier: string;
	group: string;
	label: string;
	paymentMethod: 'TRANSFER' | 'CARD' | 'DIRECT_DEBIT' | 'CHEQUE' | 'CASH' | null;
	paymentDate: string | null;
	dueDate: string | null;
	needsReview: boolean;
}

const methods: Record<string, ImportedExpense['paymentMethod']> = {
	Virement: 'TRANSFER',
	'Carte bancaire': 'CARD',
	Prélèvement: 'DIRECT_DEBIT',
	Chèque: 'CHEQUE',
	Espèce: 'CASH'
};

export function parseFrenchDate(value: string) {
	const match = /^(\d{2})\/(\d{2})\/(\d{2}|\d{4})$/.exec(value.trim());
	if (!match) return null;
	const [, day, month, year] = match;
	const date = `${year!.length === 2 ? `20${year}` : year}-${month}-${day}`;
	return isIsoDate(date) ? date : null;
}

function parseReconciliation(content: string) {
	const rows = parseCsvRecords(content, ['Ligne', 'Date de paiement proposée', 'Résultat']);
	return new Map(rows.map((row) => [row.Ligne, row]));
}

export function parseExpenseExport(content: string, today: string, reconciliation?: string) {
	const rows = parseCsvRecords(content, [
		'Numéro',
		'Date',
		'Montant',
		'Tiers',
		'Catégories',
		'Sous-catégorie',
		'Mode paiement',
		'Ref. Paiement',
		'Commentaire'
	]);
	const bank = reconciliation ? parseReconciliation(reconciliation) : undefined;
	const expenses: ImportedExpense[] = [];
	const rejected: string[] = [];
	for (const row of rows) {
		const line = row['Numéro'];
		const invoiceDate = parseFrenchDate(row.Date);
		const amount = parseHundredths(row.Montant);
		if (!invoiceDate || amount === null || amount >= 0) {
			rejected.push(`Ligne ${line} : date illisible ou montant qui n’est pas une dépense.`);
			continue;
		}
		const method = methods[row['Mode paiement']] ?? null;
		const checked = bank?.get(line);
		let paid = parseFrenchDate(row['Ref. Paiement']);
		if (checked) {
			if (['trouvé', 'probable'].includes(checked['Résultat'])) {
				paid = parseFrenchDate(checked['Date de paiement proposée']);
			} else if (checked['Résultat'] === 'espèces') paid = invoiceDate;
			else paid = null;
		}
		const upcoming = paid !== null && paid > today;
		const paymentDate = method && !upcoming ? paid : null;
		const group = [row['Catégories'], row['Sous-catégorie']].filter(Boolean).join(' / ');
		expenses.push({
			line,
			invoiceDate,
			amountCents: -amount,
			supplier: row.Tiers,
			group,
			label: row.Commentaire || row['Sous-catégorie'] || 'Dépense reprise',
			paymentMethod: paymentDate ? method : null,
			paymentDate,
			dueDate: upcoming ? paid : null,
			needsReview: (!paymentDate && !upcoming) || !row.Tiers
		});
	}
	return { expenses, rejected };
}
