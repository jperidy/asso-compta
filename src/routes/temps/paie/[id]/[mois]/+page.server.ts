import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { closeSheet, payrollSheet, reopenSheet } from '#lib/server/services/payroll';
import { sheetFor } from '#lib/server/worktime-pages';

export const load = async ({ locals, params }) => {
	const { employee, month } = await sheetFor(locals.user, params);
	return { sheet: await payrollSheet(employee.id, month) };
};

export const actions = {
	close: action(async (_, { locals, params, cookies }) => {
		const { employee, month, path } = await sheetFor(locals.user, params);
		await closeSheet(employee.id, month, locals.user!.name);
		redirectWith(cookies, path, 'Fiche validée : téléchargez le PDF et transmettez-le au cabinet.');
	}),
	reopen: action(async (_, { locals, params, cookies }) => {
		const { employee, month, path } = await sheetFor(locals.user, params);
		await reopenSheet(employee.id, month);
		redirectWith(cookies, path, 'Fiche reprise : elle suit de nouveau le calendrier.');
	})
};
