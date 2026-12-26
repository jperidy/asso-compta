export const accounts = {
	supplier: '401',
	assetSupplier: '404',
	client: '411',
	customerAdvance: '4191',
	expenseClaims: '467',
	bank: '512',
	chequesInHand: '5112',
	vouchersToRefund: '5118',
	cash: '53',
	internalTransfer: '58',
	suspense: '471',
	loan: '164',
	loanInterest: '6611',
	voucherCommission: '6278',
	gapExpense: '658',
	gapIncome: '758',
	waivedExpenses: '75412'
} as const;

export const journals = {
	AC: 'Achats',
	VE: 'Ventes',
	BQ: 'Banque',
	CA: 'Caisse',
	OD: 'Opérations diverses'
} as const;

export type Journal = keyof typeof journals;

export interface Line {
	accountCode: string;
	auxCode?: string;
	auxLabel?: string;
	debitCents: number;
	creditCents: number;
}

export interface Draft {
	journal: Journal;
	date: string;
	label: string;
	pieceRef: string;
	pieceDate: string;
	lines: Line[];
}

export interface Party {
	accountCode: string;
	auxCode?: string;
	auxLabel?: string;
}

export const treasuryAccount = (method: string) =>
	method === 'WAIVER' ? accounts.waivedExpenses : method === 'CASH' ? accounts.cash : accounts.bank;

/** Accounts this application opens itself, beyond the chart of accounts */
export const appAccounts: Record<string, string> = {
	[accounts.vouchersToRefund]: 'Chèques-vacances à encaisser',
	// The PCG lists 2181 to 2187 only: boats and engines take the free subdivision accountants use
	'2188': 'Matériel nautique, bateaux, moteurs et autres matériels'
};

/**
 * A cheque waits in hand until it is paid in, a holiday voucher until the ANCV refunds it; every other
 * means lands where it is
 */
export const receiptAccount = (method: string) =>
	method === 'CHEQUE'
		? accounts.chequesInHand
		: method === 'HOLIDAY_VOUCHER'
			? accounts.vouchersToRefund
			: treasuryAccount(method);

export const treasuryJournal = (method: string): 'BQ' | 'CA' | 'OD' =>
	method === 'WAIVER' ? 'OD' : method === 'CASH' ? 'CA' : 'BQ';

export const auxiliaryCode = (prefix: 'F' | 'C', id: number) =>
	`${prefix}${String(id).padStart(5, '0')}`;

export function transfer(debit: Party, credit: Party, amountCents: number): Line[] {
	const lines = [
		{ ...debit, debitCents: amountCents, creditCents: 0 },
		{ ...credit, debitCents: 0, creditCents: amountCents }
	];
	if (amountCents >= 0) return lines;
	return lines.map((line) => ({
		...line,
		debitCents: line.creditCents ? -line.creditCents : 0,
		creditCents: line.debitCents ? -line.debitCents : 0
	}));
}

/** An invoice split over accounts: one line per share, one line for the whole owed to (or by) the party */
export function splitInvoice(
	shares: { accountCode: string; cents: number }[],
	party: Party,
	totalCents: number
): Line[] {
	const accountLines = shares.map(
		(share) => transfer({ accountCode: share.accountCode }, party, share.cents)[0]!
	);
	const partyLine = transfer({ accountCode: shares[0]!.accountCode }, party, totalCents)[1]!;
	return [...accountLines, partyLine];
}

export function assertBalanced(lines: Line[]) {
	const debit = lines.reduce((sum, line) => sum + line.debitCents, 0);
	const credit = lines.reduce((sum, line) => sum + line.creditCents, 0);
	const negative = lines.some((line) => line.debitCents < 0 || line.creditCents < 0);
	if (lines.length < 2 || debit !== credit || debit === 0 || negative) {
		throw new Error('Unbalanced journal entry');
	}
}

export const reverseLines = (lines: Line[]): Line[] =>
	lines.map((line) => ({ ...line, debitCents: line.creditCents, creditCents: line.debitCents }));
