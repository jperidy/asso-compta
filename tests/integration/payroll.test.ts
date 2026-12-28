import { afterAll, beforeAll, expect, it } from 'vitest';
import {
	absenceRanges,
	nextMonth,
	payrollChanges,
	payrollReminders,
	previousMonth
} from '#lib/domain/payroll';
import { db } from '#lib/server/db';
import { payrollPdf } from '#lib/server/pdf/payroll';
import {
	closeSheet,
	payrollMonth,
	payrollSheet,
	reopenSheet,
	saveExtras
} from '#lib/server/services/payroll';
import {
	addContract,
	applyPattern,
	createEmployee,
	declareOvertime,
	getEmployee,
	saveDays,
	updateEmployee
} from '#lib/server/services/worktime';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let id: number;
const today = '2027-05-25';
const contract = {
	kind: 'CDI',
	convention: 'SPORT',
	startDate: '2026-01-01',
	endDate: '',
	weeklyMinutes: 2100,
	annualMinutes: null,
	modulated: true,
	leaveDays: 25,
	leaveStartMonth: 1,
	workDays: 5
};
const none = {
	bonusCents: 0,
	bonusLabel: '',
	advanceCents: 0,
	expensesCents: 0,
	transportCents: 0,
	note: ''
};
const values = (lines: { label: string; value: string }[], label: string) =>
	lines.filter((line) => line.label === label).map((line) => line.value.replace(/\s/g, ' '));

beforeAll(async () => {
	context = await freshDatabase();
	id = (await createEmployee({ name: 'Camille Dorvel', userId: null, active: true }, contract)).id;
	await createEmployee(
		{ name: 'Lou Brizalec', userId: null, active: true },
		{ ...contract, startDate: '2027-06-14' }
	);
	await applyPattern({
		employeeIds: [id],
		from: '2027-05-01',
		to: '2027-06-30',
		week: [420, 420, 420, 420, 420, 0, 0],
		skipHolidays: true
	});
});
afterAll(() => context.dispose());

it('counts months and joins the days of an absence over a week-end', () => {
	expect([nextMonth('2027-12'), previousMonth('2027-01')]).toEqual(['2028-01', '2026-12']);
	const day = (date: string, absence: string, minutes = 420) => ({
		date,
		plannedMinutes: minutes,
		workedMinutes: null,
		absence
	});
	expect(
		absenceRanges([
			day('2027-05-14', 'LEAVE'),
			day('2027-05-15', '', 0),
			day('2027-05-17', 'LEAVE'),
			day('2027-05-18', ''),
			day('2027-05-19', 'LEAVE'),
			day('2027-05-20', 'SICK'),
			day('2027-05-21', '', 0),
			day('2027-05-31', 'SICK')
		]).map(({ from, to, days }) => [from, to, days])
	).toEqual([
		['2027-05-14', '2027-05-17', 2],
		['2027-05-19', '2027-05-19', 1],
		['2027-05-20', '2027-05-20', 1],
		['2027-05-31', '2027-05-31', 1]
	]);
});

it('fills the sheet from the calendar and adds what only the direction knows', async () => {
	await saveDays(id, [
		{ date: '2027-05-03', workedMinutes: 480, absence: '' },
		{ date: '2027-05-08', workedMinutes: 300, absence: '' },
		{ date: '2027-05-10', workedMinutes: null, absence: 'LEAVE' },
		{ date: '2027-05-11', workedMinutes: null, absence: 'LEAVE' }
	]);
	await declareOvertime(
		{ employeeId: id, date: '2027-05-08', minutes: 300, compensation: 'PAY', reason: 'Raid' },
		'La direction'
	);
	await saveExtras(id, '2027-05', {
		...none,
		bonusCents: 150_00,
		bonusLabel: 'exceptionnelle',
		note: 'Nouvelle adresse'
	});
	const sheet = await payrollSheet(id, '2027-05', today);
	expect(values(sheet.lines, 'Congé payé')).toEqual([
		'Du 10/05/2027 au 11/05/2027 : 2 jours, 14 h prévues'
	]);
	expect(values(sheet.lines, 'Férié ou dimanche travaillé')).toEqual([
		'08/05/2027 (Victoire 1945) : 5 h'
	]);
	expect(values(sheet.lines, 'Heures supplémentaires, paiement')).toEqual(['08/05/2027 : 5 h']);
	expect(values(sheet.lines, 'Base mensuelle du contrat')[0]).toMatch(/^151 h 40/);
	expect(values(sheet.lines, 'Bilan des heures modulées')).toEqual([]);
	expect(
		values((await payrollSheet(id, '2027-12', today)).lines, 'Bilan des heures modulées')
	).toHaveLength(1);
	expect(payrollReminders(sheet.lines)).toEqual([
		'Férié ou dimanche travaillé : la contrepartie prévue, repos ou majoration.'
	]);
	expect(values(sheet.lines, 'Heures pas encore saisies')).toHaveLength(1);
	expect(values(sheet.lines, 'Congés restants au 31/05/2027')).toEqual([
		'23 jours, droits de la période entière compris'
	]);
	expect(values(sheet.lines, 'Prime brute')).toEqual(['150,00 € (exceptionnelle)']);
	expect(sheet.missing).toBeGreaterThan(0);
	expect(sheet.planned).toBe(5);
	// Only who has a contract that month
	expect((await payrollMonth('2027-05', today)).map((one) => one.employee.name)).toEqual([
		'Camille Dorvel'
	]);
	const june = await payrollMonth('2027-06', today);
	expect(values(june[1]!.lines, 'Début de contrat dans le mois')).toEqual(['14/06/2027']);
	expect((await payrollPdf(june)).subarray(0, 4).toString()).toBe('%PDF');
	await expect(payrollSheet(id, '2027-13', today)).rejects.toThrow('Mois');
	await expect(saveExtras(id, '2027-05', { ...none, advanceCents: -1 })).rejects.toThrow(
		'négatifs'
	);
});

it('freezes what was handed over and carries a later change to the next month', async () => {
	await closeSheet(id, '2027-05', 'La direction', today);
	await expect(saveExtras(id, '2027-05', none)).rejects.toThrow('validée');
	expect(values((await payrollSheet(id, '2027-06', today)).lines, 'À régulariser')).toEqual([]);

	await saveDays(id, [{ date: '2027-05-28', workedMinutes: null, absence: 'SICK' }]);
	const may = await payrollSheet(id, '2027-05', today);
	expect(values(may.lines, 'Arrêt maladie')).toEqual([]);
	expect(may.changes.some((change) => change.startsWith('Arrêt maladie'))).toBe(true);
	const june = await payrollSheet(id, '2027-06', today);
	expect(values(june.lines, 'À régulariser').join()).toContain(
		'Mai 2027, Arrêt maladie : Le 28/05'
	);

	await reopenSheet(id, '2027-05');
	expect((await payrollSheet(id, '2027-05', today)).extras.bonusCents).toBe(150_00);
	expect(values((await payrollSheet(id, '2027-06', today)).lines, 'À régulariser')).toEqual([]);
	expect(payrollChanges([{ label: 'A', value: '1' }], [])).toEqual(['A : rien, au lieu de 1']);
});

it('does not tell the leave left before the day of the balance carried over', async () => {
	await updateEmployee(id, {
		name: 'Camille Dorvel',
		userId: null,
		active: true,
		leaveBalanceHundredths: -900,
		leaveBalanceDate: '2027-06-30'
	});
	const of = async (month: string) => (await payrollSheet(id, month, today)).lines;
	expect(values(await of('2027-05'), 'Congés restants au 31/05/2027')).toEqual([]);
	expect(values(await of('2027-06'), 'Congés restants au 30/06/2027')).toEqual([
		'−9 jours, droits de la période entière compris'
	]);
});

it('keeps to the contract, and corrects a last pay after it ended', async () => {
	const seasonal = await createEmployee(
		{ name: 'Sacha Tremeur', userId: null, active: true },
		{ ...contract, kind: 'CDD', startDate: '2027-06-01', endDate: '2027-07-10' }
	);
	await applyPattern({
		employeeIds: [seasonal.id],
		from: '2027-06-01',
		to: '2027-07-10',
		week: [420, 420, 420, 420, 420, 0, 0],
		skipHolidays: true
	});
	// Hours left in the calendar by a contract cut short
	await db().workDay.createMany({
		data: [{ employeeId: seasonal.id, date: '2027-07-12', plannedMinutes: 420 }]
	});
	const july = await payrollSheet(seasonal.id, '2027-07', today);
	expect(values(july.lines, 'Heures travaillées')).toEqual(['49 h sur 7 jours']);
	expect(july.planned).toBe(7);

	await closeSheet(seasonal.id, '2027-07', 'La direction', today);
	const names = async (month: string) =>
		(await payrollMonth(month, today)).map((one) => one.employee.name);
	expect(await names('2027-08')).not.toContain('Sacha Tremeur');
	await saveDays(seasonal.id, [{ date: '2027-07-09', workedMinutes: null, absence: 'SICK' }]);
	expect(await names('2027-08')).toContain('Sacha Tremeur');
	await closeSheet(seasonal.id, '2027-08', 'La direction', today);
	// Told once, then only when it is no longer so
	expect(await names('2027-09')).not.toContain('Sacha Tremeur');
	await saveDays(seasonal.id, [{ date: '2027-07-09', workedMinutes: 420, absence: '' }]);
	const september = await payrollSheet(seasonal.id, '2027-09', today);
	const undone = values(september.lines, 'À régulariser');
	expect(undone.length).toBeGreaterThan(0);
	expect(undone.every((text) => text.startsWith('Ne plus tenir compte de : Juillet 2027'))).toBe(
		true
	);
	await closeSheet(seasonal.id, '2027-09', 'La direction', today);
	expect(await names('2027-10')).not.toContain('Sacha Tremeur');
});

it('does not call a change the leave that a later balance hides', () => {
	const line = { label: 'Congés restants au 30/11/2026', value: '5 jours' };
	expect(payrollChanges([line], [])).toEqual([]);
	expect(payrollChanges([line], [{ ...line, value: '4 jours' }])).toHaveLength(1);
});

it('brings someone back in the team with a new contract, not with an old one', async () => {
	const former = { name: 'Noa Kerlidec', userId: null, active: false };
	const person = await createEmployee(former, { ...contract, endDate: '2026-11-28' });
	const old = { ...contract, startDate: '2025-04-01', endDate: '2025-10-31' };
	expect(await addContract(person.id, old, today)).toEqual({ isBack: false });
	expect((await getEmployee(person.id))!.active).toBe(false);
	const next = { ...contract, kind: 'APPRENTICE', startDate: '2027-06-01' };
	expect(await addContract(person.id, next, today)).toEqual({ isBack: true });
	const back = (await getEmployee(person.id))!;
	expect([back.active, back.contracts.length]).toEqual([true, 3]);
	expect(await addContract(person.id, { ...next, startDate: '2028-06-01' }, today)).toEqual({
		isBack: false
	});
});
