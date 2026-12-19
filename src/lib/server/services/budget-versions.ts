import { computedAmount } from '#lib/domain/budget';
import { differences, parseSnapshot, type Snapshot } from '#lib/domain/budget-versions';
import { isIsoDate } from '#lib/domain/dates';
import { db, type Tx } from '../db';
import { BusinessError } from '../errors';
import { recordActivity } from './activity';

export const listVariables = (year: number) =>
	db().budgetVariable.findMany({ where: { year }, orderBy: { name: 'asc' } });

/** The years that have assumptions, plus the current and the next one so a new budget can be started */
export async function variableYears(now = new Date().getFullYear()) {
	const rows = await db().budgetVariable.findMany({ distinct: ['year'], select: { year: true } });
	return [...new Set([...rows.map((row) => row.year), now, now + 1])].sort((a, b) => b - a);
}

/**
 * Starts the assumptions of a year from those of the year before: variables the target does not have yet,
 * and the calculated lines still without a calculation. Nothing existing is overwritten.
 */
export async function copyVariables(from: number, to: number) {
	if (from === to) throw new BusinessError('Choisissez deux années différentes.');
	return db().$transaction(async (tx) => {
		const sources = await tx.budgetVariable.findMany({ where: { year: from } });
		if (!sources.length) throw new BusinessError(`Aucune hypothèse en ${from} à reprendre.`);
		const existing = await tx.budgetVariable.findMany({ where: { year: to } });
		const known = new Map(existing.map((item) => [item.name, item.id]));
		let created = 0;
		for (const source of sources) {
			if (known.has(source.name)) continue;
			const copy = await tx.budgetVariable.create({
				data: {
					year: to,
					name: source.name,
					valueHundredths: source.valueHundredths,
					unit: source.unit,
					explanation: source.explanation
				}
			});
			known.set(copy.name, copy.id);
			created++;
		}
		const names = new Map(sources.map((item) => [item.id, item.name]));
		const lines = await tx.budget.findMany({
			where: { year: from, quantityVariableId: { not: null }, priceVariableId: { not: null } }
		});
		let formulas = 0;
		for (const line of lines) {
			const quantityId = known.get(names.get(line.quantityVariableId!) ?? '');
			const priceId = known.get(names.get(line.priceVariableId!) ?? '');
			if (!quantityId || !priceId) continue;
			const target = await tx.budget.findUnique({
				where: { year_lineId: { year: to, lineId: line.lineId } }
			});
			if (target?.quantityVariableId) continue;
			const [quantity, price] = await Promise.all([
				tx.budgetVariable.findUniqueOrThrow({ where: { id: quantityId } }),
				tx.budgetVariable.findUniqueOrThrow({ where: { id: priceId } })
			]);
			const data = {
				quantityVariableId: quantityId,
				priceVariableId: priceId,
				formulaSign: line.formulaSign,
				amountCents: computedAmount(
					quantity.valueHundredths,
					price.valueHundredths,
					line.formulaSign === -1 ? -1 : 1
				)
			};
			await tx.budget.upsert({
				where: { year_lineId: { year: to, lineId: line.lineId } },
				create: { year: to, lineId: line.lineId, ...data },
				update: data
			});
			formulas++;
		}
		return { created, formulas };
	});
}

export interface VariableInput {
	year: number;
	name: string;
	valueHundredths: number;
	unit: string;
	explanation: string;
}

export async function saveVariable(input: VariableInput, id?: number) {
	if (!input.name.trim()) throw new BusinessError('Donnez un nom à la variable.');
	const twin = await db().budgetVariable.findFirst({
		where: { year: input.year, name: input.name, NOT: id ? { id } : undefined }
	});
	if (twin) throw new BusinessError('Une hypothèse de cette année porte déjà ce nom.');
	if (!id) return db().budgetVariable.create({ data: input });
	return db().$transaction(async (tx) => {
		const changes = {
			name: input.name,
			valueHundredths: input.valueHundredths,
			unit: input.unit,
			explanation: input.explanation
		};
		const saved = await tx.budgetVariable.update({ where: { id }, data: changes });
		await refreshFormulas(tx, id);
		return saved;
	});
}

async function refreshFormulas(tx: Tx, variableId: number) {
	const rows = await tx.budget.findMany({
		where: { OR: [{ quantityVariableId: variableId }, { priceVariableId: variableId }] },
		include: { quantityVariable: true, priceVariable: true }
	});
	for (const row of rows) {
		if (!row.quantityVariable || !row.priceVariable) continue;
		await tx.budget.update({
			where: { year_lineId: { year: row.year, lineId: row.lineId } },
			data: {
				amountCents: computedAmount(
					row.quantityVariable.valueHundredths,
					row.priceVariable.valueHundredths,
					row.formulaSign === -1 ? -1 : 1
				)
			}
		});
	}
}

export interface FormulaInput {
	year: number;
	lineId: number;
	quantityVariableId: number;
	priceVariableId: number;
	sign: 1 | -1;
}

export async function saveFormula(input: FormulaInput) {
	if (input.quantityVariableId === input.priceVariableId) {
		throw new BusinessError('Choisissez deux hypothèses différentes : une quantité et un prix.');
	}
	await db().$transaction(async (tx) => {
		const [quantity, price] = await Promise.all([
			tx.budgetVariable.findUniqueOrThrow({ where: { id: input.quantityVariableId } }),
			tx.budgetVariable.findUniqueOrThrow({ where: { id: input.priceVariableId } })
		]);
		const data = {
			quantityVariableId: quantity.id,
			priceVariableId: price.id,
			formulaSign: input.sign,
			amountCents: computedAmount(quantity.valueHundredths, price.valueHundredths, input.sign)
		};
		await tx.budget.upsert({
			where: { year_lineId: { year: input.year, lineId: input.lineId } },
			create: { year: input.year, lineId: input.lineId, ...data },
			update: data
		});
	});
}

export const removeFormula = (year: number, lineId: number) =>
	db().budget.update({
		where: { year_lineId: { year, lineId } },
		data: { quantityVariableId: null, priceVariableId: null }
	});

export const listFormulas = (year: number) =>
	db().budget.findMany({
		where: { year, quantityVariableId: { not: null }, priceVariableId: { not: null } },
		include: { line: true, quantityVariable: true, priceVariable: true },
		orderBy: { lineId: 'asc' }
	});

export const deleteVariable = (id: number) => db().budgetVariable.delete({ where: { id } });

async function currentSnapshot(year: number): Promise<Snapshot> {
	const [budgets, variables] = await Promise.all([
		db().budget.findMany({ where: { year, amountCents: { not: null } } }),
		listVariables(year)
	]);
	return {
		amounts: budgets.map((row) => ({ lineId: row.lineId, amountCents: row.amountCents! })),
		variables: variables.map(({ name, valueHundredths, unit }) => ({ name, valueHundredths, unit }))
	};
}

export async function validateBudget(input: {
	year: number;
	name: string;
	validatedOn: string;
	body: string;
}) {
	if (!input.name.trim()) throw new BusinessError('Donnez un nom à cette version.');
	if (!isIsoDate(input.validatedOn)) throw new BusinessError('Indiquez la date de validation.');
	const snapshot = await currentSnapshot(input.year);
	if (!snapshot.amounts.length) throw new BusinessError('Le budget de cette année est vide.');
	return db().$transaction(async (tx) => {
		const version = await tx.budgetVersion.create({
			data: { ...input, snapshot: JSON.stringify(snapshot) }
		});
		await recordActivity(tx, {
			action: 'BUDGET',
			entityType: 'BUDGETVERSION',
			entityId: version.id,
			detail: `Budget ${input.year} validé : ${input.name}`
		});
		return version;
	});
}

export const listVersions = () =>
	db().budgetVersion.findMany({
		select: { id: true, year: true, name: true, validatedOn: true, body: true },
		orderBy: [{ year: 'desc' }, { id: 'desc' }]
	});

export async function getVersion(id: number) {
	const version = await db().budgetVersion.findUnique({ where: { id } });
	if (!version) return null;
	const frozen = parseSnapshot(version.snapshot);
	const current = await currentSnapshot(version.year);
	const lines = await db().budgetLine.findMany();
	const names = new Map(lines.map((line) => [line.id, line.name]));
	return {
		version,
		variables: frozen.variables,
		total: frozen.amounts.reduce((sum, row) => sum + row.amountCents, 0),
		changes: differences(frozen.amounts, current.amounts).map((row) => ({
			...row,
			name: names.get(row.lineId) ?? 'Poste supprimé'
		}))
	};
}
