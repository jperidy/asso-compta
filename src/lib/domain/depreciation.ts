import type { Line } from './accounting';

export const depreciationExpenseAccount = '6811';

/** Straight-line depreciation of an asset account sits on its twin in class 28: 2154 is written off in 28154 */
export const depreciationAccount = (assetCode: string) => `28${assetCode.slice(1)}`;

export interface DepreciationRow {
	assetCode: string;
	yearCents: number;
}

export function depreciationLines(rows: DepreciationRow[]): Line[] {
	const byAccount = new Map<string, number>();
	for (const { assetCode, yearCents } of rows) {
		if (yearCents <= 0) continue;
		const account = depreciationAccount(assetCode);
		byAccount.set(account, (byAccount.get(account) ?? 0) + yearCents);
	}
	const credits = [...byAccount].map(([accountCode, creditCents]) => ({
		accountCode,
		debitCents: 0,
		creditCents
	}));
	const total = credits.reduce((sum, line) => sum + line.creditCents, 0);
	return total
		? [{ accountCode: depreciationExpenseAccount, debitCents: total, creditCents: 0 }, ...credits]
		: [];
}
