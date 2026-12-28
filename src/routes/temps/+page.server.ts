import { error, redirect } from '@sveltejs/kit';
import { today } from '#lib/domain/dates';
import { team } from '#lib/server/services/worktime';
import { reader, yearParam } from '#lib/server/worktime-pages';

export const load = async ({ locals, url }) => {
	const access = await reader(locals.user);
	const year = yearParam(url);
	if (!access.board) {
		if (access.employeeId) redirect(303, '/mes-heures');
		error(403, 'Aucune fiche de temps n’est liée à votre compte : voyez avec la direction.');
	}
	const rows = await team(year);
	return {
		access,
		year,
		today: today(),
		rows: rows.map((row) => ({
			id: row.employee.id,
			name: row.employee.name,
			annualMinutes: row.annualMinutes,
			plannedMinutes: row.plannedMinutes,
			doneMinutes: row.doneMinutes,
			gapMinutes: row.gapMinutes,
			expectedMinutes: row.expectedMinutes,
			excessMinutes: row.excessMinutes,
			overtimeMinutes: row.overtimeMinutes,
			leaveDays: row.leaveDays,
			leaveCarried: row.leaveCarried !== null,
			leaveTaken: row.leaveTaken,
			leavePlanned: row.leavePlanned,
			missingDays: row.missingDays,
			errors: row.alerts.filter((alert) => alert.level === 'error').length,
			warnings: row.alerts.filter((alert) => alert.level === 'warning').length
		}))
	};
};
