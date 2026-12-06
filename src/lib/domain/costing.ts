export const expenseItems = {
	fuel: 'Carburant',
	supplies: 'Petit matériel et fournitures',
	travel: 'Transport et déplacements',
	other: 'Autres frais'
} as const;

export type ExpenseItem = keyof typeof expenseItems;

export const expenseKeys = Object.keys(expenseItems) as ExpenseItem[];

export interface CostingSettings {
	hoursPerDayHundredths: number;
	annualOverheadCents: number;
	annualOtherCostsCents: number;
	equipmentValueCents: number;
	equipmentYears: number;
	equipmentDaysPerYear: number;
	marginBasisPoints: number;
}

export interface StaffTime {
	hourlyCostCents: number;
	billedSharePercent: number;
	days: number;
	extraHours: number;
}

export interface CostingInput {
	staff: StaffTime[];
	equipmentDays: number;
	expensesCents: number;
	subcontractingCents: number;
}

export function minimumPrice(input: CostingInput, settings: CostingSettings) {
	const hoursPerDay = settings.hoursPerDayHundredths / 100;
	const staffCents = input.staff.reduce((sum, person) => {
		const hours = person.days * hoursPerDay + person.extraHours;
		const share = person.billedSharePercent > 0 ? person.billedSharePercent / 100 : 1;
		return sum + (hours * person.hourlyCostCents) / share;
	}, 0);
	const equipmentLife = settings.equipmentYears * settings.equipmentDaysPerYear;
	const equipmentCents =
		equipmentLife > 0 ? (input.equipmentDays * settings.equipmentValueCents) / equipmentLife : 0;
	const directCents = Math.round(
		staffCents + equipmentCents + input.expensesCents + input.subcontractingCents
	);
	const overheadRate =
		settings.annualOtherCostsCents > 0
			? settings.annualOverheadCents / settings.annualOtherCostsCents
			: 0;
	const overheadCents = Math.round(directCents * overheadRate);
	const costCents = directCents + overheadCents;
	const marginCents = Math.round((costCents * settings.marginBasisPoints) / 10000);
	return {
		staffCents: Math.round(staffCents),
		equipmentCents: Math.round(equipmentCents),
		directCents,
		overheadCents,
		costCents,
		marginCents,
		minimumCents: costCents + marginCents
	};
}

export function priceCheck(
	price: ReturnType<typeof minimumPrice>,
	totals: { subtotalCents: number; totalCents: number },
	participants: number
) {
	const level =
		price.minimumCents === 0
			? 'unknown'
			: totals.totalCents < price.costCents
				? 'loss'
				: totals.totalCents < price.minimumCents
					? 'low'
					: 'ok';
	const perParticipant = participants > 0 ? totals.totalCents / participants : 0;
	return {
		level: level as 'unknown' | 'loss' | 'low' | 'ok',
		requiredParticipants:
			perParticipant > 0 ? Math.ceil(price.minimumCents / perParticipant) : null,
		maxDiscountBasisPoints:
			totals.subtotalCents > 0
				? Math.max(0, Math.floor((1 - price.minimumCents / totals.subtotalCents) * 10000))
				: 0
	};
}

export interface SavedCosting {
	staff: StaffTime[];
	equipmentDays: number;
	expenses: Record<ExpenseItem, number>;
	subcontractingCents: number;
}

export function costingInput(saved: SavedCosting): CostingInput {
	return {
		staff: saved.staff.map(({ hourlyCostCents, billedSharePercent, days, extraHours }) => ({
			hourlyCostCents,
			billedSharePercent,
			days,
			extraHours
		})),
		equipmentDays: saved.equipmentDays,
		expensesCents: expenseKeys.reduce((sum, key) => sum + saved.expenses[key], 0),
		subcontractingCents: saved.subcontractingCents
	};
}
