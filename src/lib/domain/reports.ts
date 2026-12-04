export interface ReportLine {
	accountCode: string;
	accountLabel: string;
	debitCents: number;
	creditCents: number;
}

export function trialBalance(lines: ReportLine[]) {
	const rows = new Map<string, ReportLine>();
	for (const line of lines) {
		const row = rows.get(line.accountCode) ?? { ...line, debitCents: 0, creditCents: 0 };
		row.debitCents += line.debitCents;
		row.creditCents += line.creditCents;
		rows.set(line.accountCode, row);
	}
	return [...rows.values()].sort((a, b) => a.accountCode.localeCompare(b.accountCode));
}

export function incomeStatement(lines: ReportLine[]) {
	const balance = trialBalance(lines);
	const section = (prefix: '6' | '7') =>
		balance
			.filter((row) => row.accountCode.startsWith(prefix))
			.map((row) => ({
				accountCode: row.accountCode,
				accountLabel: row.accountLabel,
				amountCents:
					prefix === '6' ? row.debitCents - row.creditCents : row.creditCents - row.debitCents
			}));
	const sum = (rows: { amountCents: number }[]) =>
		rows.reduce((total, row) => total + row.amountCents, 0);
	const expenses = section('6');
	const income = section('7');
	return {
		expenses,
		income,
		expenseCents: sum(expenses),
		incomeCents: sum(income),
		resultCents: sum(income) - sum(expenses)
	};
}
