import { daysBetween } from './actions';
import { addDays, formatDate } from './dates';
import { formatEuros } from './money';
import {
	absences,
	compensations,
	contractOn,
	contractKinds,
	expectedOf,
	formatDays,
	formatDuration,
	publicHolidays,
	type Compensation,
	type Contract,
	type ContractKind,
	type Day
} from './worktime';

/** One element of the pay, as the accountant reads it */
export interface PayrollLine {
	label: string;
	value: string;
}

export interface PayrollExtras {
	bonusCents: number;
	bonusLabel: string;
	advanceCents: number;
	expensesCents: number;
	transportCents: number;
	note: string;
}

export const noExtras: PayrollExtras = {
	bonusCents: 0,
	bonusLabel: '',
	advanceCents: 0,
	expensesCents: 0,
	transportCents: 0,
	note: ''
};

export const isMonth = (value: string) => /^20\d{2}-(0[1-9]|1[0-2])$/.test(value);

export function monthPeriod(month: string) {
	const next = nextMonth(month);
	return { from: `${month}-01`, to: addDays(`${next}-01`, -1) };
}

export const nextMonth = (month: string) => addDays(`${month}-28`, 7).slice(0, 7);
export const previousMonth = (month: string) => addDays(`${month}-01`, -1).slice(0, 7);

export const monthsBetween = (from: string, to: string) =>
	(Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 +
	Number(to.slice(5)) -
	Number(from.slice(5));

/** The contract that pays the month: the last one of those running in it */
export function contractOfMonth(contracts: Contract[], month: string) {
	const { from, to } = monthPeriod(month);
	return contracts
		.filter((one) => one.startDate <= to && (!one.endDate || one.endDate >= from))
		.sort((a, b) => b.startDate.localeCompare(a.startDate))[0];
}

/** Days off in a row that do not cut an absence: a week-end and a public holiday */
const daysOffInside = 3;

/** « Du 7 au 12 » rather than six days: a week-end in between does not cut an absence */
export function absenceRanges(days: Day[]) {
	const ranges: { absence: string; from: string; to: string; days: number; minutes: number }[] = [];
	let open: (typeof ranges)[number] | null = null;
	for (const day of days) {
		const counts = day.absence !== '' && day.absence !== 'HOLIDAY';
		const follows = open && daysBetween(open.to, day.date) <= daysOffInside + 1;
		if (counts && open?.absence === day.absence && follows) {
			open.to = day.date;
			open.days++;
			open.minutes += day.plannedMinutes;
		} else if (counts) {
			open = {
				absence: day.absence,
				from: day.date,
				to: day.date,
				days: 1,
				minutes: day.plannedMinutes
			};
			ranges.push(open);
		} else if (expectedOf(day) > 0) {
			open = null;
		}
	}
	return ranges;
}

const isSunday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay() === 0;

/** Hours planned before the start or after the end of the contracts are not to be paid */
export const paidDays = (days: Day[], contracts: Contract[]) =>
	days.filter((day) => contractOn(contracts, day.date));

/** Days before today nobody has entered, and those still to come, for which the planned hours stand */
export function payrollGaps(days: Day[], today: string) {
	const open = days.filter(
		(day) => !day.absence && day.plannedMinutes > 0 && day.workedMinutes === null
	);
	return {
		missing: open.filter((day) => day.date < today).length,
		planned: open.filter((day) => day.date >= today).length
	};
}

const leaveLabel = 'Congés restants au';
export const correctionLabel = 'À régulariser';
export const estimateLabel = 'Heures pas encore saisies';
/** Said once, about the sheet itself: never compared */
const remarks = [correctionLabel, estimateLabel];

/** What the calendar cannot say and the accountant would call back for */
export function payrollReminders(lines: PayrollLine[]) {
	const has = (label: string) => lines.some((line) => line.label === label);
	return [
		has('Début de contrat dans le mois') &&
			'Entrée : le salaire brut et le groupe de classification.',
		has('Fin de contrat dans le mois') &&
			'Sortie : le motif (fin de CDD, démission, rupture…) et le sort des congés restants.',
		has(absences.SICK) &&
			'Arrêt maladie : le dernier jour travaillé, et si le salaire est maintenu (subrogation). Joignez l’arrêt.',
		has(absences.OTHER) && 'Autre absence : sa nature, et si elle est payée ou non.',
		has('Férié ou dimanche travaillé') &&
			'Férié ou dimanche travaillé : la contrepartie prévue, repos ou majoration.'
	].filter((text) => text !== false);
}

export function payrollLines(input: {
	month: string;
	days: Day[];
	contracts: Contract[];
	overtime: { date: string; minutes: number; compensation: string }[];
	extras: PayrollExtras;
	/** Days of leave left at the end of the month; null when it cannot be told */
	leaveLeft: number | null;
	/** Hours of the whole year, and those of the contracts */
	year?: { minutes: number; owed: number };
}): PayrollLine[] {
	const { month, contracts, overtime, extras } = input;
	const days = paidDays(input.days, contracts);
	const { from, to } = monthPeriod(month);
	const lines: PayrollLine[] = [];
	const say = (label: string, value: string) => value && lines.push({ label, value });
	const contract = contractOfMonth(contracts, month);
	if (contract) {
		say(
			'Contrat',
			`${contractKinds[contract.kind as ContractKind]}, ${formatDuration(contract.weeklyMinutes)} par semaine${contract.modulated ? ', heures modulées sur l’année' : ''}`
		);
	}
	if (contract?.modulated) {
		say(
			'Base mensuelle du contrat',
			`${formatDuration(Math.round((contract.weeklyMinutes * 52) / 12))} ; les heures du mois sont données pour information`
		);
	}
	for (const one of contracts) {
		if (one.startDate >= from && one.startDate <= to) {
			say('Début de contrat dans le mois', formatDate(one.startDate));
		}
		if (one.endDate && one.endDate >= from && one.endDate <= to) {
			say('Fin de contrat dans le mois', formatDate(one.endDate));
		}
	}
	const worked = days.filter((day) => day.absence !== 'SICK' && expectedOf(day) > 0);
	const hours = worked.reduce((sum, day) => sum + expectedOf(day), 0);
	say('Heures travaillées', `${formatDuration(hours)} sur ${formatDays(worked.length)}`);
	const holidays = publicHolidays(Number(month.slice(0, 4)));
	for (const day of worked) {
		const name = holidays.get(day.date) ?? (isSunday(day.date) ? 'dimanche' : '');
		if (!name) continue;
		say(
			'Férié ou dimanche travaillé',
			`${formatDate(day.date)} (${name}) : ${formatDuration(expectedOf(day))}`
		);
	}
	for (const range of absenceRanges(days)) {
		const when =
			range.from === range.to
				? `Le ${formatDate(range.from)}`
				: `Du ${formatDate(range.from)} au ${formatDate(range.to)}`;
		say(
			absences[range.absence as keyof typeof absences],
			`${when} : ${formatDays(range.days)}${range.minutes ? `, ${formatDuration(range.minutes)} prévues` : ''}`
		);
	}
	for (const kind of Object.keys(compensations) as Compensation[]) {
		for (const item of overtime) {
			if (item.compensation !== kind || item.date < from || item.date > to) continue;
			say(
				`Heures supplémentaires, ${compensations[kind].toLowerCase()}`,
				`${formatDate(item.date)} : ${formatDuration(item.minutes)}`
			);
		}
	}
	if (
		input.year &&
		contract?.modulated &&
		(month.endsWith('-12') || contract.endDate?.startsWith(month))
	) {
		say(
			'Bilan des heures modulées',
			`${formatDuration(input.year.minutes)} sur l’année, pour ${formatDuration(input.year.owed)} au contrat`
		);
	}
	if (input.leaveLeft !== null) {
		say(
			`${leaveLabel} ${formatDate(to)}`,
			`${formatDays(input.leaveLeft)}, droits de la période entière compris`
		);
	}
	const money = (label: string, cents: number, note = '') =>
		cents && say(label, `${formatEuros(cents)}${note ? ` (${note})` : ''}`);
	money('Prime brute', extras.bonusCents, extras.bonusLabel);
	money('Acompte déjà versé', extras.advanceCents);
	money('Frais à rembourser', extras.expensesCents);
	money('Titre de transport, coût payé par la personne', extras.transportCents);
	say('Observations', extras.note);
	return lines;
}

const grouped = (lines: PayrollLine[]) => {
	const found = new Map<string, string[]>();
	for (const { label, value } of lines) found.set(label, [...(found.get(label) ?? []), value]);
	return found;
};

/** What is no longer as it was closed, in words the accountant can act on */
export function payrollChanges(closed: PayrollLine[], now: PayrollLine[]) {
	const [before, after] = [
		grouped(closed.filter((line) => !remarks.includes(line.label))),
		grouped(now)
	];
	return [...new Set([...before.keys(), ...after.keys()])].flatMap((label) => {
		// A balance entered since starts later: the leave of that month can no longer be told
		if (label.startsWith(leaveLabel) && !after.has(label)) return [];
		const [old, current] = [before.get(label), after.get(label)].map(
			(values) => values?.join(' ; ') ?? 'rien'
		);
		return old === current ? [] : [`${label} : ${current}, au lieu de ${old}`];
	});
}
