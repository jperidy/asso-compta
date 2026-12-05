import { dayGap } from '#lib/domain/bank';
import { starterOrder, type StarterFile } from '#lib/domain/starter';
import { db, type Tx } from '../db';
import { BusinessError } from '../errors';
import { assignBudgetLines, historyPrefix } from './bank';

type Rows<Kind> = Extract<StarterFile, { kind: Kind }>['rows'];

async function lineIds(tx: Tx) {
	const byName = new Map((await tx.budgetLine.findMany()).map((l) => [l.name, l.id]));
	return (name: string) => {
		if (!name) return null;
		const id = byName.get(name);
		if (!id) throw new BusinessError(`Poste de budget inconnu : ${name}.`);
		return id;
	};
}

async function importLines(tx: Tx, rows: Rows<'lines'>) {
	for (const row of rows) {
		await tx.budgetLine.upsert({ where: { name: row.name }, create: row, update: row });
	}
	return `${rows.length} poste(s) de budget`;
}

async function importHistory(tx: Tx, rows: Rows<'history'>) {
	const accounts = await tx.bankAccount.findMany({ include: { transactions: true } });
	const line = await lineIds(tx);
	let added = 0;
	let sorted = 0;
	let counter = 0;
	for (const number of new Set(rows.map((r) => r.account))) {
		const account = accounts.find((a) => a.number === number);
		if (!account) {
			throw new BusinessError(
				`Compte ${number} inconnu : importez d’abord un relevé OFX qui le contient.`
			);
		}
		const own = rows.filter((r) => r.account === number);
		// Each stored operation answers for one row at most, so that importing twice adds nothing
		const unclaimed = [...account.transactions];
		const claim = (test: (t: (typeof unclaimed)[number]) => boolean) => {
			const index = unclaimed.findIndex(test);
			return index < 0 ? undefined : unclaimed.splice(index, 1)[0];
		};
		let knownSince = account.knownSince;
		for (const row of own) {
			const budgetLineId = line(row.line);
			const covered = row.operationDate >= account.statementSince;
			const same = covered
				? (claim((t) => t.amountCents === row.amountCents && t.date === row.operationDate) ??
					claim((t) => t.amountCents === row.amountCents && dayGap(t.date, row.date) <= 4))
				: claim(
						(t) =>
							t.fitid.startsWith(historyPrefix) &&
							t.amountCents === row.amountCents &&
							t.date === row.date &&
							t.label === row.label
					);
			if (same) {
				if (budgetLineId) {
					await tx.bankTransaction.update({ where: { id: same.id }, data: { budgetLineId } });
					sorted++;
				}
				continue;
			}
			// The bank statement is the reference over the period it covers
			if (covered) continue;
			await tx.bankTransaction.create({
				data: {
					accountId: account.id,
					fitid: `${historyPrefix}${Date.now().toString(36)}-${counter++}`,
					date: row.date,
					amountCents: row.amountCents,
					label: row.label,
					budgetLineId,
					archived: true
				}
			});
			if (row.date < knownSince) knownSince = row.date;
			added++;
		}
		await tx.bankAccount.update({ where: { id: account.id }, data: { knownSince } });
	}
	return `${added} opération(s) d’historique ajoutée(s), ${sorted} rangée(s) par poste`;
}

async function importRules(tx: Tx, rows: Rows<'rules'>) {
	const line = await lineIds(tx);
	const categories = new Map((await tx.category.findMany()).map((c) => [c.label, c.id]));
	for (const row of rows) {
		let categoryId: number | null = null;
		let accountCode = '';
		if (/^\d+$/.test(row.nature)) {
			if (!(await tx.account.findUnique({ where: { code: row.nature } }))) {
				throw new BusinessError(`Compte inconnu : ${row.nature}.`);
			}
			accountCode = row.nature;
		} else if (row.nature) {
			categoryId = categories.get(row.nature) ?? null;
			if (!categoryId) throw new BusinessError(`Catégorie inconnue : ${row.nature}.`);
		}
		const { pattern, minCents } = row;
		const data = { pattern, minCents, categoryId, accountCode, budgetLineId: line(row.line) };
		const where = { pattern_minCents: { pattern, minCents } };
		await tx.bankRule.upsert({ where, create: data, update: data });
	}
	return `${rows.length} règle(s)`;
}

async function importBudgets(tx: Tx, rows: Rows<'budgets'>) {
	const line = await lineIds(tx);
	for (const row of rows) {
		const key = { year: row.year, lineId: line(row.line)! };
		const data = { amountCents: row.amountCents, actualCents: row.actualCents };
		await tx.budget.upsert({
			where: { year_lineId: key },
			create: { ...key, ...data },
			update: data
		});
	}
	return `${rows.length} montant(s) de budget`;
}

async function importInvestments(tx: Tx, rows: Rows<'investments'>) {
	let added = 0;
	const existing = await tx.investmentItem.findMany();
	for (const row of rows) {
		const known = existing.some(
			(e) => e.family === row.family && e.label === row.label && e.year === row.year
		);
		if (known) continue;
		await tx.investmentItem.create({ data: row });
		added++;
	}
	return `${added} ligne(s) de plan d’investissement`;
}

export async function importStarter(files: StarterFile[]) {
	const sorted = [...files].sort(
		(a, b) => starterOrder.indexOf(a.kind) - starterOrder.indexOf(b.kind)
	);
	const results = await db().$transaction(
		async (tx) => {
			const done: string[] = [];
			for (const file of sorted) {
				if (file.kind === 'lines') done.push(await importLines(tx, file.rows));
				else if (file.kind === 'history') done.push(await importHistory(tx, file.rows));
				else if (file.kind === 'rules') done.push(await importRules(tx, file.rows));
				else if (file.kind === 'budgets') done.push(await importBudgets(tx, file.rows));
				else done.push(await importInvestments(tx, file.rows));
			}
			return done;
		},
		{ timeout: 300000, maxWait: 10000 }
	);
	// Rules may have just arrived: sort what the history did not
	const assigned = await assignBudgetLines();
	if (assigned) results.push(`${assigned} opération(s) rangée(s) par les règles`);
	return results;
}
