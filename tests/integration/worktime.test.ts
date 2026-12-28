import { createPublicKey, verify } from 'node:crypto';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
	isReminderToken,
	pushPublicKey,
	reminderToken,
	sendEveningReminders,
	sendPush,
	subscribe,
	subscriptionCount,
	vapidHeader
} from '#lib/server/services/push';
import { requiredAccess } from '#lib/server/access';
import { levelForPath } from '#lib/domain/permissions';
import { createBackup, readBackup, restoreBackup } from '#lib/server/backup';
import { db } from '#lib/server/db';
import {
	contractData,
	accessOf,
	applyAdjustment,
	applyPattern,
	canEnterTime,
	canOpenWorktime,
	canReadTime,
	createEmployee,
	declareOvertime,
	employeesToRemind,
	enterDays,
	setReminder,
	getEmployee,
	listEmployees,
	updateContract,
	updateEmployee,
	proposeAdjustment,
	saveDays,
	yearOf
} from '#lib/server/services/worktime';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let employeeId: number;
let staffId: number;

const user = (email: string, access: string) =>
	db().user.create({ data: { email, name: email, access } });

beforeAll(async () => {
	context = await freshDatabase();
	staffId = (await user('camille@example.org', 'equipe:limited')).id;
	employeeId = (
		await createEmployee(
			{ name: 'Camille', userId: staffId, active: true },
			{
				kind: 'CDI',
				convention: 'SPORT',
				startDate: '2027-01-01',
				endDate: '',
				weeklyMinutes: 35 * 60,
				annualMinutes: null,
				modulated: true,
				leaveDays: 25,
				leaveStartMonth: 6,
				workDays: 5
			}
		)
	).id;
});

afterAll(() => context.dispose());

describe('working time', () => {
	it('plans a year around the holidays', async () => {
		await applyPattern({
			employeeIds: [employeeId],
			from: '2027-01-01',
			to: '2027-12-31',
			week: [420, 420, 420, 420, 420, 0, 0],
			skipHolidays: true
		});
		const year = (await yearOf(employeeId, 2027, '2027-01-01'))!;
		expect(year.annualMinutes).toBe(1582 * 60);
		expect(year.days.find((day) => day.date === '2027-05-06')?.plannedMinutes).toBe(0);
		// 254 working days of 7 hours go beyond the yearly hours
		expect(year.excessMinutes).toBe(254 * 420 - 1582 * 60);
	});

	it('compares what is entered with what was planned and counts leave', async () => {
		await saveDays(
			employeeId,
			[
				{ date: '2027-01-04', workedMinutes: 480, absence: '', plannedMinutes: 0 },
				{ date: '2027-01-05', workedMinutes: null, absence: 'LEAVE' }
			],
			{ planned: false }
		);
		const year = (await yearOf(employeeId, 2027, '2027-01-08'))!;
		expect(year.gapMinutes).toBe(60);
		expect(year.days[3]?.plannedMinutes).toBe(420);
		expect([year.leaveTaken, year.leavePlanned]).toEqual([1, 0]);
		expect(year.missingDays).toBe(2);
		expect(year.leavePeriod).toEqual({ from: '2026-06-01', to: '2027-05-31' });
		// From June the days of the spring belong to the period before
		expect((await yearOf(employeeId, 2027, '2027-06-02'))!.leaveTaken).toBe(0);
	});

	it('starts from the balance of the payslip, whatever was entered before it', async () => {
		const sheet = { name: 'Camille', userId: staffId, active: true };
		const left = async () => {
			const year = (await yearOf(employeeId, 2027, '2027-01-08'))!;
			return [year.leaveDays, year.leaveTaken, year.leavePlanned];
		};
		await updateEmployee(employeeId, {
			...sheet,
			leaveBalanceHundredths: -900,
			leaveBalanceDate: '2027-01-05'
		});
		// The day of leave of 5 January is already in the balance
		expect(await left()).toEqual([-9, 0, 0]);
		// Another change of the record leaves it alone
		await updateEmployee(employeeId, sheet);
		expect(await left()).toEqual([-9, 0, 0]);
		await updateEmployee(employeeId, {
			...sheet,
			leaveBalanceHundredths: 1250,
			leaveBalanceDate: '2027-01-04'
		});
		expect(await left()).toEqual([12.5, 1, 0]);
		await expect(
			updateEmployee(employeeId, {
				...sheet,
				leaveBalanceHundredths: 100_01,
				leaveBalanceDate: '2027-01-04'
			})
		).rejects.toThrow('solde');
		await updateEmployee(employeeId, {
			...sheet,
			leaveBalanceHundredths: 0,
			leaveBalanceDate: ''
		});
		expect((await left()).slice(1)).toEqual([1, 0]);
	});

	it('brings the days to come back to the yearly hours, overtime included', async () => {
		await declareOvertime(
			{ employeeId, date: '2027-03-01', minutes: 600, compensation: 'REST', reason: 'Régate' },
			'La présidence'
		);
		const proposal = (await proposeAdjustment(employeeId, 2027, '2027-06-30'))!;
		expect(proposal.proposedMinutes).toBeLessThan(proposal.currentMinutes);
		await applyAdjustment(employeeId, 2027, '2027-06-30');
		const year = (await yearOf(employeeId, 2027, '2027-06-30'))!;
		expect(Math.abs(year.excessMinutes)).toBeLessThan(15);
		expect(year.days.find((day) => day.date === '2027-01-07')?.plannedMinutes).toBe(420);
	});

	it('writes the cells changed on the calendar and keeps who entered them', async () => {
		const today = '2027-07-07';
		const direction = { name: 'La direction', director: true };
		const row = (date: string) =>
			db().workDay.findUniqueOrThrow({ where: { employeeId_date: { employeeId, date } } });
		const { plannedMinutes } = await row('2027-07-08');
		const changed = await enterDays(
			[
				{ employeeId, date: '2027-07-06', value: '6h30' },
				{ employeeId, date: '2027-07-09', value: '5' },
				{ employeeId, date: '2027-07-08', value: 'C' }
			],
			direction,
			today
		);
		expect(changed).toBe(3);
		expect(await row('2027-07-06')).toMatchObject({
			workedMinutes: 390,
			enteredBy: 'La direction'
		});
		expect((await row('2027-07-06')).enteredAt).toBeInstanceOf(Date);
		// A change of plan is not an entry
		expect(await row('2027-07-09')).toMatchObject({ plannedMinutes: 300, enteredBy: '' });
		expect(await row('2027-07-08')).toMatchObject({ absence: 'LEAVE', plannedMinutes });
		expect(
			await enterDays([{ employeeId, date: '2027-07-06', value: '6,5' }], direction, today)
		).toBe(0);
		await expect(
			enterDays(
				[{ employeeId, date: '2027-07-12', value: '4' }],
				{ name: 'Camille', director: false },
				today
			)
		).rejects.toThrow('seule la direction');
	});

	it('follows the employee through a backup that keeps the accounts', async () => {
		const backup = await readBackup(await createBackup());
		await restoreBackup(backup, { keepAccounts: true });
		const entered = await db().workDay.findUniqueOrThrow({
			where: { employeeId_date: { employeeId, date: '2027-07-06' } }
		});
		expect(entered.enteredAt).toBeInstanceOf(Date);
		expect((await db().employee.findUniqueOrThrow({ where: { id: employeeId } })).userId).toBe(
			staffId
		);
	});
});

describe('contract days', () => {
	it('refuses a week that is not of five or six days', () => {
		const base = {
			kind: 'CDI',
			convention: 'SPORT',
			startDate: '2027-01-01',
			endDate: '',
			weeklyMinutes: 35 * 60,
			annualMinutes: null,
			modulated: true,
			leaveDays: 30,
			leaveStartMonth: 6
		};
		expect(contractData({ ...base, workDays: 6 }).leaveDays).toBe(30);
		expect(() => contractData({ ...base, workDays: 7 })).toThrow('5 ou 6 jours');
	});
});

describe('changing a contract', () => {
	it('updates a contract of the person only', async () => {
		const employee = (await listEmployees())[0]!;
		const [contract] = (await getEmployee(employee.id))!.contracts;
		const input = {
			kind: 'CDI',
			convention: 'SPORT',
			startDate: contract!.startDate,
			endDate: '',
			weeklyMinutes: contract!.weeklyMinutes,
			annualMinutes: contract!.annualMinutes,
			modulated: true,
			leaveDays: 30,
			leaveStartMonth: 6,
			workDays: 6
		};
		await updateContract(employee.id, contract!.id, input);
		const changed = (await getEmployee(employee.id))!.contracts.find((c) => c.id === contract!.id);
		expect(changed).toMatchObject({ leaveDays: 30, workDays: 6 });
		await expect(updateContract(employee.id + 100, contract!.id, input)).rejects.toThrow(
			'introuvable'
		);
	});
});

describe('who sees what', () => {
	const reader = async (id: number) => {
		const row = await db().user.findUniqueOrThrow({ where: { id } });
		return { ...row, access: row.access ?? '' };
	};

	it('lets an employee read and enter their own time only', async () => {
		const access = await accessOf(await reader(staffId));
		expect([canReadTime(access, employeeId), canEnterTime(access, employeeId)]).toEqual([
			true,
			true
		]);
		expect([canReadTime(access, employeeId + 1), access.board, access.director]).toEqual([
			false,
			false,
			false
		]);
	});

	it('gives the board a reading and the director everything', async () => {
		const other = await user('dominique@example.org', 'depenses:read');
		expect(await canOpenWorktime(await reader(other.id))).toBe(false);
		await db().user.update({ where: { id: other.id }, data: { access: 'equipe:read' } });
		let access = await accessOf(await reader(other.id));
		expect([canReadTime(access, employeeId), canEnterTime(access, employeeId)]).toEqual([
			true,
			false
		]);
		await db().user.update({ where: { id: other.id }, data: { access: 'equipe:write' } });
		access = await accessOf(await reader(other.id));
		expect(canEnterTime(access, employeeId)).toBe(true);
	});

	it('shuts an employee account out of everything else', () => {
		for (const path of ['/depenses', '/banque', '/contacts', '/budget']) {
			expect(levelForPath('equipe:limited', path), path).toBe('none');
		}
		for (const path of ['/temps', '/temps/1']) {
			expect(levelForPath('equipe:limited', path), path).toBe('limited');
		}
		for (const path of ['/profil', '/aide']) {
			expect(levelForPath('equipe:limited', path), path).toBe('limited');
		}
		expect(requiredAccess('/temps/1', 'POST')).toBe('read');
	});
});

describe('evening reminder', () => {
	it('reaches the people with hours to enter, unless they turned it off or are away', async () => {
		const planned = (await yearOf(employeeId, 2027))!.days.find(
			(d) => d.plannedMinutes > 0 && d.workedMinutes === null && !d.absence
		)!;
		const found = await employeesToRemind(planned.date);
		expect(found.map((one) => one.email)).toEqual(['camille@example.org']);
		await setReminder(employeeId, false);
		expect(await employeesToRemind(planned.date)).toEqual([]);
		await setReminder(employeeId, true);
		await saveDays(employeeId, [{ date: planned.date, workedMinutes: null, absence: 'LEAVE' }]);
		expect(await employeesToRemind(planned.date)).toEqual([]);
	});
});

describe('push reminders', () => {
	const endpoint = 'https://push.example.org/send/abc';
	afterEach(() => vi.unstubAllGlobals());

	it('signs the request with the key it hands to the browsers', async () => {
		const header = await vapidHeader(endpoint, 'https://compta.example.org', 1_800_000_000_000);
		const [, token, key] = /^vapid t=(.+), k=(.+)$/.exec(header)!;
		expect(key).toBe(await pushPublicKey());
		const [head, claims, signature] = token!.split('.');
		expect(JSON.parse(Buffer.from(claims!, 'base64url').toString())).toMatchObject({
			aud: 'https://push.example.org',
			sub: 'https://compta.example.org'
		});
		const raw = Buffer.from(key!, 'base64url');
		const publicKey = createPublicKey({
			key: {
				kty: 'EC',
				crv: 'P-256',
				x: raw.subarray(1, 33).toString('base64url'),
				y: raw.subarray(33).toString('base64url')
			},
			format: 'jwk'
		});
		expect(
			verify(
				'sha256',
				Buffer.from(`${head}.${claims}`),
				{ key: publicKey, dsaEncoding: 'ieee-p1363' },
				Buffer.from(signature!, 'base64url')
			)
		).toBe(true);
	});

	it('sends once a day to the devices of the people with hours to enter', async () => {
		const planned = (await yearOf(employeeId, 2027))!.days.find(
			(d) => d.plannedMinutes > 0 && d.workedMinutes === null && !d.absence
		)!;
		await subscribe(employeeId, endpoint);
		const calls: string[] = [];
		vi.stubGlobal('fetch', async (url: URL) => {
			calls.push(String(url));
			return new Response(null, { status: 201 });
		});
		expect(await sendEveningReminders(planned.date, 'https://compta.example.org')).toEqual({
			sent: 1,
			failed: 0,
			already: false
		});
		expect(calls).toEqual([endpoint]);
		expect((await sendEveningReminders(planned.date, 'https://compta.example.org')).already).toBe(
			true
		);
		expect(calls).toHaveLength(1);
	});

	it('forgets a device the push service says is gone, and refuses a wrong token', async () => {
		vi.stubGlobal('fetch', async () => new Response(null, { status: 410 }));
		expect(await sendPush(endpoint, 'https://compta.example.org')).toBe(410);
		expect(await subscriptionCount(employeeId)).toBe(0);
		expect(await isReminderToken(await reminderToken())).toBe(true);
		expect(await isReminderToken('autre')).toBe(false);
		await expect(subscribe(employeeId, 'http://push.example.org/x')).rejects.toThrow();
	});
});
