import { accounts } from '#lib/domain/accounting';
import { dayGap } from '#lib/domain/bank';
import { db } from '../db';

// Natures offered when classifying that have no category
const usual = ['58', accounts.loan, accounts.loanInterest];

/** Which budget line the existing data most often gives to each account */
async function suggestions() {
	const [lines, entries, rules, purchases] = await Promise.all([
		db().bankTransaction.findMany({
			where: { budgetLineId: { not: null } },
			include: { account: true }
		}),
		db().journalEntry.findMany({
			where: { sourceType: 'BANK', reversesId: null, reversedBy: null },
			include: { lines: true }
		}),
		db().bankRule.findMany({ include: { category: true } }),
		db().purchase.findMany({
			where: { cancelledAt: null, paymentDate: { not: null } },
			include: { category: true }
		})
	]);
	const votes = new Map<string, Map<number, number>>();
	const vote = (code: string, lineId: number) => {
		const tally = votes.get(code) ?? new Map<number, number>();
		votes.set(code, tally.set(lineId, (tally.get(lineId) ?? 0) + 1));
	};
	const byId = new Map(lines.map((l) => [l.id, l]));
	for (const entry of entries) {
		const line = byId.get(entry.sourceId);
		if (!line) continue;
		for (const { accountCode } of entry.lines) {
			if (accountCode !== line.account.accountCode) vote(accountCode, line.budgetLineId!);
		}
	}
	for (const rule of rules) {
		const code = rule.category?.accountCode ?? rule.accountCode;
		if (code && rule.budgetLineId) vote(code, rule.budgetLineId);
	}
	for (const purchase of purchases) {
		const line = lines.find(
			(l) => l.amountCents === -purchase.amountCents && dayGap(l.date, purchase.paymentDate!) <= 3
		);
		if (line) vote(purchase.category.accountCode, line.budgetLineId!);
	}
	return new Map(
		[...votes].map(([code, tally]) => [code, [...tally].sort((a, b) => b[1] - a[1])[0]![0]])
	);
}

/** The natures that can be chosen, with their budget line and what the data suggests */
export async function listNatures() {
	const [categories, chart, found] = await Promise.all([
		db().category.findMany({ where: { active: true } }),
		db().account.findMany({ orderBy: { code: 'asc' } }),
		suggestions()
	]);
	const names = new Map<string, string[]>();
	for (const c of categories) {
		names.set(c.accountCode, [...(names.get(c.accountCode) ?? []), c.label]);
	}
	return chart
		.filter((a) => names.has(a.code) || usual.includes(a.code) || a.budgetLineId)
		.map((a) => ({
			code: a.code,
			label: names.get(a.code)?.join(', ') ?? a.label,
			budgetLineId: a.budgetLineId,
			suggestedId: found.get(a.code) ?? null
		}));
}

export async function setNatureLines(choices: Map<string, number | null>) {
	await db().$transaction(
		[...choices].map(([code, budgetLineId]) =>
			db().account.update({ where: { code }, data: { budgetLineId } })
		)
	);
	return sortBookedLines();
}

export async function applySuggestions() {
	const empty = (await listNatures()).filter((n) => !n.budgetLineId && n.suggestedId);
	await setNatureLines(new Map(empty.map((n) => [n.code, n.suggestedId])));
	return empty.length;
}

/** Operations already booked but in no budget line get the one of their nature */
async function sortBookedLines() {
	const [lines, entries, chart] = await Promise.all([
		db().bankTransaction.findMany({
			where: { budgetLineId: null, posted: true },
			include: { account: true }
		}),
		db().journalEntry.findMany({
			where: { sourceType: 'BANK', reversesId: null, reversedBy: null },
			include: { lines: true }
		}),
		db().account.findMany({ where: { budgetLineId: { not: null } } })
	]);
	const byAccount = new Map(chart.map((a) => [a.code, a.budgetLineId]));
	const found = lines.flatMap((line) => {
		const entry = entries.find((e) => e.sourceId === line.id);
		const main = entry?.lines
			.filter((l) => l.accountCode !== line.account.accountCode)
			.sort((a, b) => b.debitCents + b.creditCents - a.debitCents - a.creditCents)[0];
		const budgetLineId = byAccount.get(main?.accountCode ?? '');
		return budgetLineId ? [{ id: line.id, budgetLineId }] : [];
	});
	await db().$transaction(
		found.map(({ id, budgetLineId }) =>
			db().bankTransaction.update({
				where: { id },
				data: { budgetLineId, budgetSource: 'NATURE' }
			})
		)
	);
	return found.length;
}
