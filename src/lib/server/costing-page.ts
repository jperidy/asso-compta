import { z } from 'zod';
import { expenseKeys } from '#lib/domain/costing';
import { parseHundredths } from '#lib/domain/money';
import { canEstimateCosts } from '#lib/server/access';
import { db } from './db';
import { getOrganization } from './services/directory';
import { getCosting, saveCosting } from './services/sales';

// Calculations saved before expenses were itemised hold a single amount
const itemised = (value: unknown) => {
	const saved = value as { expensesCents?: number; expenses?: unknown };
	return saved.expenses ? saved : { ...saved, expenses: { fuel: saved.expensesCents ?? 0 } };
};

const cents = z.number().default(0);

const stored = z.object({
	staff: z.array(
		z.object({
			staffRateId: z.number(),
			name: z.string(),
			hourlyCostCents: z.number(),
			billedSharePercent: z.number(),
			days: z.number(),
			extraHours: z.number()
		})
	),
	equipmentDays: z.number(),
	expenses: z.object({ fuel: cents, supplies: cents, travel: cents, other: cents }),
	subcontractingCents: z.number()
});

export async function readCosting(data: FormData): Promise<string> {
	const rates = await db().staffRate.findMany();
	const column = (name: string) => data.getAll(name).map(String);
	const number = (value: string | undefined) => (parseHundredths(value || '0') ?? 0) / 100;
	const days = column('days');
	const hours = column('extraHours');
	const staff = column('staffRateId').flatMap((value, index) => {
		const rate = rates.find((r) => r.id === Number(value));
		if (!rate) return [];
		return [
			{
				staffRateId: rate.id,
				name: rate.name,
				hourlyCostCents: rate.hourlyCostCents,
				billedSharePercent: rate.billedSharePercent,
				days: number(days[index]),
				extraHours: number(hours[index])
			}
		];
	});
	const amount = (name: string) => parseHundredths(String(data.get(name) || '0')) ?? 0;
	return JSON.stringify({
		staff,
		equipmentDays: number(String(data.get('equipmentDays') ?? '')),
		expenses: Object.fromEntries(expenseKeys.map((key) => [key, amount(key)])),
		subcontractingCents: amount('subcontracting')
	});
}

// Holds salary costs: only call this for a profile that may estimate costs
export async function costingData(saleId?: number) {
	const {
		hoursPerDayHundredths,
		annualOverheadCents,
		annualOtherCostsCents,
		equipmentValueCents,
		equipmentYears,
		equipmentDaysPerYear,
		marginBasisPoints
	} = await getOrganization();
	const saved = saleId ? await getCosting(saleId) : null;
	return {
		input: saved ? stored.parse(itemised(JSON.parse(saved))) : null,
		rates: await db().staffRate.findMany({ where: { active: true }, orderBy: { name: 'asc' } }),
		settings: {
			hoursPerDayHundredths,
			annualOverheadCents,
			annualOtherCostsCents,
			equipmentValueCents,
			equipmentYears,
			equipmentDaysPerYear,
			marginBasisPoints
		}
	};
}

export async function saveSubmittedCosting(
	saleId: number,
	data: FormData,
	user?: { access: string } | null
) {
	if (!canEstimateCosts(user) || !data.has('equipmentDays')) return;
	await saveCosting(saleId, await readCosting(data));
}
