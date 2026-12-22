import type { Line } from './accounting';

export interface AccountNet {
	accountCode: string;
	netCents: number;
}

const profitAccount = '120';
const lossAccount = '129';

const isResultAccount = (code: string) => code.startsWith('6') || code.startsWith('7');

const asLine = (accountCode: string, netCents: number): Line =>
	netCents > 0
		? { accountCode, debitCents: netCents, creditCents: 0 }
		: { accountCode, debitCents: 0, creditCents: -netCents };

/** The entry that opens the next year: balance sheet accounts as they stand, the year's result in 12 */
export function carryForward(balances: AccountNet[]): Line[] {
	// Class 8 records gifts in kind: it is neither part of the result nor of the balance sheet
	const sheet = balances.filter(
		(b) => !isResultAccount(b.accountCode) && !b.accountCode.startsWith('8') && b.netCents !== 0
	);
	const net = balances
		.filter((b) => isResultAccount(b.accountCode))
		.reduce((sum, b) => sum + b.netCents, 0);
	const lines = sheet.map((b) => asLine(b.accountCode, b.netCents));
	if (net !== 0) lines.push(asLine(net < 0 ? profitAccount : lossAccount, net));
	return lines;
}

/** `required` blocks the closing; `advisory` is worth a look but may rightly stay empty; `info` is only a reminder */
export type ChecklistKind = 'required' | 'advisory' | 'info';

export interface ChecklistItem {
	id: string;
	label: string;
	ok: boolean;
	detail: string;
	href: string;
	kind?: ChecklistKind;
}

export const kindOf = (item: ChecklistItem): ChecklistKind => item.kind ?? 'required';

/** What blocks the closing */
export const blocking = (items: ChecklistItem[]) =>
	items.filter((item) => kindOf(item) === 'required' && !item.ok);

/** The step to do now: the first one, in the order of the list, that is not done and is not a mere reminder */
export const nextStep = (items: ChecklistItem[]) =>
	items.find((item) => kindOf(item) !== 'info' && !item.ok);
