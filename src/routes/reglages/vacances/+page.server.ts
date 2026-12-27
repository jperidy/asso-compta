import { addDays, today } from '#lib/domain/dates';
import { action } from '#lib/server/forms';
import {
	refreshSchoolHolidays,
	schoolHolidaysBetween,
	schoolHolidaysStatus
} from '#lib/server/services/school-holidays';

export const load = async () => ({
	status: await schoolHolidaysStatus(),
	periods: await schoolHolidaysBetween(today(), addDays(today(), 1100))
});

export const actions = {
	default: action(async () => {
		const count = await refreshSchoolHolidays();
		return { done: `Calendrier scolaire à jour : ${count} périodes lues.` };
	})
};
