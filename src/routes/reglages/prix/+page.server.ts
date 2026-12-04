import { z } from 'zod';
import { db } from '#lib/server/db';
import { action, hundredths, id, parse, percent, required } from '#lib/server/forms';
import { organizationView } from '#lib/server/organization';

export const load = async () => ({
	organization: await organizationView(),
	staff: await db().staffRate.findMany({ orderBy: { name: 'asc' } })
});

const positive = hundredths.refine((value) => value >= 0, 'Le montant doit être positif.');
const count = z.coerce.number().int().min(0).max(100000);

export const actions = {
	costing: action(async (data) => {
		const input = parse(
			{
				hoursPerDay: hundredths.refine((v) => v > 0 && v <= 2400, 'Entre 0 et 24 heures.'),
				annualOverhead: positive,
				annualOtherCosts: positive,
				equipmentValue: positive,
				equipmentYears: count,
				equipmentDaysPerYear: count,
				margin: percent
			},
			data
		);
		await db().organization.update({
			where: { id: 1 },
			data: {
				hoursPerDayHundredths: input.hoursPerDay,
				annualOverheadCents: input.annualOverhead,
				annualOtherCostsCents: input.annualOtherCosts,
				equipmentValueCents: input.equipmentValue,
				equipmentYears: input.equipmentYears,
				equipmentDaysPerYear: input.equipmentDaysPerYear,
				marginBasisPoints: input.margin
			}
		});
		return { done: 'Paramètres de prix enregistrés.' };
	}),
	addStaff: action(async (data) => {
		const { staffName, hourlyCost, billedShare } = parse(
			{
				staffName: required,
				hourlyCost: positive,
				billedShare: z.coerce.number().int().min(0).max(100, 'Entre 0 et 100.')
			},
			data
		);
		await db().staffRate.create({
			data: { name: staffName, hourlyCostCents: hourlyCost, billedSharePercent: billedShare }
		});
		return { done: 'Personne ajoutée.' };
	}),
	removeStaff: action(async (data) => {
		const { staff } = parse({ staff: id }, data);
		await db().staffRate.delete({ where: { id: staff } });
		return { done: 'Personne retirée.' };
	})
};
