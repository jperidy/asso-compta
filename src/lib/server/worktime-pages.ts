import { error } from '@sveltejs/kit';
import { today } from '#lib/domain/dates';
import { optionalCount, parse, required, text, checkbox, optionalId, date } from './forms';
import { leaveDaysFor, parseDuration } from '#lib/domain/worktime';
import { z } from 'zod';
import { BusinessError } from './errors';
import {
	accessOf,
	canEnterTime,
	canReadTime,
	getEmployee,
	type ContractInput,
	type Reader
} from './services/worktime';

export async function reader(user: Reader | null) {
	if (!user) error(403, 'Connectez-vous.');
	return accessOf(user);
}

/** The employee of a page, after checking what the reader may do with their time */
export async function employeeFor(
	user: Reader | null,
	id: string,
	need: 'read' | 'enter' | 'director' | 'board'
) {
	const access = await reader(user);
	const employee = await getEmployee(Number(id) || 0);
	const allowed =
		employee &&
		{
			read: canReadTime(access, employee.id),
			enter: canEnterTime(access, employee.id),
			director: access.director,
			board: access.board
		}[need];
	// Not found and not allowed read alike: nothing tells who is employed
	if (!allowed) error(403, 'Vous n’avez pas accès à cette fiche.');
	return { access, employee };
}

export async function directorOnly(user: Reader | null) {
	const access = await reader(user);
	if (!access.director) error(403, 'Réservé à la direction.');
	return access;
}

export const yearParam = (url: URL) => {
	const year = Number(url.searchParams.get('annee'));
	return Number.isInteger(year) && year >= 2000 && year <= 2100
		? year
		: Number(today().slice(0, 4));
};

export function duration(data: FormData, name: string, label: string, maxHours?: number) {
	const minutes = parseDuration(String(data.get(name) ?? ''), maxHours);
	if (minutes === undefined) {
		throw new BusinessError(`${label} : indiquez des heures, par exemple 7 ou 7h30.`);
	}
	return minutes;
}

export const readEmployee = (data: FormData) => {
	const input = parse({ name: required, userId: optionalId, active: checkbox }, data);
	return { name: input.name, userId: input.userId, active: input.active };
};

export function readContract(data: FormData): ContractInput {
	const input = parse(
		{
			kind: z.enum(['CDI', 'CDD', 'SEASONAL', 'APPRENTICE', 'OTHER']),
			convention: z.enum(['SPORT', 'OTHER']),
			startDate: date,
			endDate: text,
			modulated: checkbox,
			workDays: z.enum(['5', '6']).transform(Number),
			leaveDays: optionalCount,
			leaveStartMonth: z.enum(['1', '6', '9']).transform(Number)
		},
		data
	);
	return {
		...input,
		weeklyMinutes: duration(data, 'weekly', 'Heures par semaine', 48) ?? 0,
		annualMinutes: annual(data),
		leaveDays: input.leaveDays ?? leaveDaysFor(input.workDays)
	};
}

function annual(data: FormData) {
	const value = String(data.get('annual') ?? '').replace(/\s/g, '');
	if (!value) return null;
	if (!/^\d{1,4}$/.test(value)) {
		throw new BusinessError('Heures par an : un nombre entier, par exemple 1582.');
	}
	return Number(value) * 60;
}
