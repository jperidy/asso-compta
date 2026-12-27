import { misplacedText } from '#lib/server/services/planning';
import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { addDays, isIsoDate, today } from '#lib/domain/dates';
import { absenceLetter, weekStart } from '#lib/domain/worktime';
import { BusinessError } from '#lib/server/errors';
import { redirectWith } from '#lib/server/flash';
import { action, parse } from '#lib/server/forms';
import { daysOf, enterDays, yearOf } from '#lib/server/services/worktime';
import { reader } from '#lib/server/worktime-pages';

const dayOf = (url: URL, now: string) => {
	const asked = url.searchParams.get('jour') ?? '';
	return isIsoDate(asked) ? asked : now;
};

export const load = async ({ locals, url }) => {
	const access = await reader(locals.user);
	const now = today();
	if (!access.employeeId) return { linked: false as const, today: now };
	const date = dayOf(url, now);
	const from = weekStart(date);
	const [[day], week, report] = await Promise.all([
		daysOf(access.employeeId, date, date),
		daysOf(access.employeeId, from, addDays(from, 6)),
		yearOf(access.employeeId, Number(date.slice(0, 4)))
	]);
	return {
		linked: true as const,
		today: now,
		date,
		day: day!,
		week,
		report: {
			annualMinutes: report!.annualMinutes,
			doneMinutes: report!.doneMinutes,
			plannedMinutes: report!.plannedMinutes,
			expectedMinutes: report!.expectedMinutes,
			gapMinutes: report!.gapMinutes,
			missingDays: report!.missingDays,
			reminder: report!.employee.reminder
		}
	};
};

export const actions = {
	default: action(async (data, { locals, cookies }) => {
		const access = await reader(locals.user);
		if (!access.employeeId) error(403, 'Aucune fiche de temps n’est liée à votre compte.');
		const { date, hours, absence } = parse(
			{
				date: z.string().refine(isIsoDate),
				hours: z.string().default(''),
				absence: z.enum(['', 'LEAVE', 'SICK', 'HOLIDAY', 'OTHER']).default('')
			},
			data
		);
		if (date > today())
			throw new BusinessError('Ce jour n’est pas encore passé : seul le prévu existe.');
		const value = absence ? absenceLetter(absence) : hours;
		const changed = await enterDays([{ employeeId: access.employeeId, date, value }], {
			name: locals.user!.name,
			director: false
		});
		redirectWith(
			cookies,
			`/mes-heures?jour=${date}`,
			changed
				? `Journée enregistrée.${await misplacedText(locals.user, access.employeeId)}`
				: 'Rien n’a changé.'
		);
	})
};
