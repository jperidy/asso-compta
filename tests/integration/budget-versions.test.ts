import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { saveBudgetLine, setBudget } from '#lib/server/services/budget';
import {
	copyVariables,
	deleteVariable,
	getVersion,
	listFormulas,
	listVariables,
	removeFormula,
	saveFormula,
	saveVariable,
	validateBudget,
	variableYears
} from '#lib/server/services/budget-versions';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let courses: number;
let fuel: number;

beforeAll(async () => {
	context = await freshDatabase();
	courses = (
		await saveBudgetLine({ name: 'Stages', section: 'Activité', role: 'REVENUE', method: 'REPLAY' })
	).id;
	fuel = (
		await saveBudgetLine({
			name: 'Carburant',
			section: 'Charges',
			role: 'EXTERNAL_COST',
			method: 'REPLAY'
		})
	).id;
});
afterAll(() => context.dispose());

const input = { year: 2026, name: 'Budget initial', validatedOn: '2026-01-20', body: 'Conseil' };

describe('budget hypotheses and versions', () => {
	it('keeps named variables, refusing a twin', async () => {
		await saveVariable({
			year: 2026,
			name: 'Stagiaires',
			valueHundredths: 12000,
			unit: '',
			explanation: ''
		});
		await expect(
			saveVariable({
				year: 2026,
				name: 'Stagiaires',
				valueHundredths: 1,
				unit: '',
				explanation: ''
			})
		).rejects.toThrow('déjà');
		expect((await listVariables(2026)).map((v) => v.name)).toEqual(['Stagiaires']);
	});

	it('refuses to validate an empty budget', async () => {
		await expect(validateBudget(input)).rejects.toThrow('vide');
	});

	it('freezes the amounts and the variables, then shows what moved since', async () => {
		await setBudget(
			2026,
			new Map([
				[courses, 50000],
				[fuel, -8000]
			])
		);
		const version = await validateBudget(input);
		await setBudget(2026, new Map([[fuel, -12000]]));
		await saveVariable(
			{ year: 2026, name: 'Stagiaires', valueHundredths: 15000, unit: '', explanation: '' },
			1
		);
		const found = (await getVersion(version.id))!;
		expect(found.total).toBe(42000);
		expect(found.variables).toEqual([{ name: 'Stagiaires', valueHundredths: 12000, unit: '' }]);
		expect(found.changes).toEqual([
			{
				lineId: fuel,
				frozenCents: -8000,
				currentCents: -12000,
				deltaCents: -4000,
				name: 'Carburant'
			}
		]);
		expect(await db().activityLog.count({ where: { action: 'BUDGET' } })).toBe(1);
	});

	it('keeps a version when a variable is deleted', async () => {
		await deleteVariable(1);
		expect(await listVariables(2026)).toEqual([]);
		expect((await getVersion(1))?.variables).toHaveLength(1);
	});
});

describe('budget amounts calculated from hypotheses', () => {
	const amountOf = async () =>
		(
			await db().budget.findUniqueOrThrow({
				where: { year_lineId: { year: 2028, lineId: courses } }
			})
		).amountCents;

	it('multiplies a quantity by a price and follows a changed hypothesis', async () => {
		const quantity = await saveVariable({
			year: 2028,
			name: 'Stages vendus',
			valueHundredths: 5000,
			unit: 'stages',
			explanation: ''
		});
		const price = await saveVariable({
			year: 2028,
			name: 'Tarif du stage',
			valueHundredths: 24000,
			unit: '€',
			explanation: ''
		});
		await expect(
			saveFormula({
				year: 2028,
				lineId: courses,
				quantityVariableId: quantity.id,
				priceVariableId: quantity.id,
				sign: 1
			})
		).rejects.toThrow('deux hypothèses différentes');
		await saveFormula({
			year: 2028,
			lineId: courses,
			quantityVariableId: quantity.id,
			priceVariableId: price.id,
			sign: 1
		});
		expect(await amountOf()).toBe(1200000);
		await saveVariable(
			{ year: 2026, name: 'Stages vendus', valueHundredths: 6000, unit: 'stages', explanation: '' },
			quantity.id
		);
		expect(await amountOf()).toBe(1440000);
		expect(await listFormulas(2028)).toHaveLength(1);
	});

	it('ends the calculation when another amount is typed, and keeps the amount when removed', async () => {
		await setBudget(2028, new Map([[courses, 999900]]));
		expect(await listFormulas(2028)).toHaveLength(0);
		expect(await amountOf()).toBe(999900);
		await removeFormula(2028, courses);
		expect(await amountOf()).toBe(999900);
	});
});

describe('assumptions of each year', () => {
	it('keeps a set per year and starts the next year from the one before without touching it', async () => {
		const quantity = await saveVariable({
			year: 2030,
			name: 'Stages',
			valueHundredths: 1000,
			unit: '',
			explanation: ''
		});
		const price = await saveVariable({
			year: 2030,
			name: 'Tarif',
			valueHundredths: 10000,
			unit: '€',
			explanation: ''
		});
		await saveFormula({
			year: 2030,
			lineId: courses,
			quantityVariableId: quantity.id,
			priceVariableId: price.id,
			sign: 1
		});
		expect(await listVariables(2031)).toEqual([]);
		expect(await copyVariables(2030, 2031)).toEqual({ created: 2, formulas: 1 });
		const next = await listVariables(2031);
		expect(next.map((v) => v.name)).toEqual(['Stages', 'Tarif']);
		await saveVariable(
			{ year: 2031, name: 'Tarif', valueHundredths: 11000, unit: '€', explanation: '' },
			next[1]!.id
		);
		expect((await listVariables(2030))[1]!.valueHundredths).toBe(10000);
		const budget = await db().budget.findUniqueOrThrow({
			where: { year_lineId: { year: 2031, lineId: courses } }
		});
		expect(budget.amountCents).toBe(110000);
		expect(await copyVariables(2030, 2031)).toEqual({ created: 0, formulas: 0 });
		await expect(copyVariables(2040, 2041)).rejects.toThrow('Aucune hypothèse');
		expect(await variableYears(2029)).toEqual(expect.arrayContaining([2031, 2030, 2029]));
	});
});
