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

export interface DatedLine {
	accountCode: string;
	date: string;
	debitCents: number;
	creditCents: number;
}

const cashAccount = '53';
const suspenseAccount = '471';
const transitAccount = '58';
const waitingAccounts = ['5112', '5118'];
/** Accounts whose balance may rightly lie on the other side of their class: stock changes, rebates */
const eitherSide = ['603', '609', '619', '629', '709', '713'];

/** What the books of a year show that a closing must not carry over unseen */
export function ledgerChecks(lines: DatedLine[]) {
	const net = new Map<string, number>();
	for (const line of lines) {
		net.set(
			line.accountCode,
			(net.get(line.accountCode) ?? 0) + line.debitCents - line.creditCents
		);
	}
	const balanceOf = (prefixes: string[]) =>
		[...net]
			.filter(([code, cents]) => cents !== 0 && prefixes.some((prefix) => code.startsWith(prefix)))
			.map(([accountCode, netCents]) => ({ accountCode, netCents }))
			.sort((a, b) => a.accountCode.localeCompare(b.accountCode));
	// Each till on its own: one in credit is not made good by another one
	const tills = new Map<string, Map<string, number>>();
	for (const line of lines) {
		if (!line.accountCode.startsWith(cashAccount)) continue;
		const byDay = tills.get(line.accountCode) ?? new Map<string, number>();
		byDay.set(line.date, (byDay.get(line.date) ?? 0) + line.debitCents - line.creditCents);
		tills.set(line.accountCode, byDay);
	}
	let lowest: { accountCode: string; date: string; cents: number } | null = null;
	for (const [accountCode, byDay] of tills) {
		let cash = 0;
		for (const [date, cents] of [...byDay].sort(([a], [b]) => a.localeCompare(b))) {
			cash += cents;
			if (cash < 0 && (!lowest || cash < lowest.cents)) lowest = { accountCode, date, cents: cash };
		}
	}
	const unallocatedCents = (net.get(profitAccount) ?? 0) + (net.get(lossAccount) ?? 0);
	const wrongSide = [...net]
		.filter(([code, cents]) => {
			if (eitherSide.some((prefix) => code.startsWith(prefix))) return false;
			return (code.startsWith('6') && cents < 0) || (code.startsWith('7') && cents > 0);
		})
		.map(([accountCode, netCents]) => ({ accountCode, netCents }))
		.sort((a, b) => a.accountCode.localeCompare(b.accountCode));
	return {
		cashLowest: lowest,
		unallocatedCents,
		uncleared: balanceOf([suspenseAccount]),
		transit: balanceOf([transitAccount]),
		waiting: balanceOf(waitingAccounts),
		wrongSide
	};
}
