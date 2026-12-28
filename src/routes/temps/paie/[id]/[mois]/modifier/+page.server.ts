import { error } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action, optionalHundredths, parse, text } from '#lib/server/forms';
import { payrollSheet, saveExtras } from '#lib/server/services/payroll';
import { sheetFor } from '#lib/server/worktime-pages';

export const load = async ({ locals, params }) => {
	const { employee, month } = await sheetFor(locals.user, params);
	const sheet = await payrollSheet(employee.id, month);
	if (sheet.closedOn) error(409, 'Cette fiche est validée : reprenez-la pour la modifier.');
	const { extras, title } = sheet;
	return { name: employee.name, title, extras, id: employee.id, month };
};

export const actions = {
	default: action(async (data, { locals, params, cookies }) => {
		const { employee, month, path } = await sheetFor(locals.user, params);
		const input = parse(
			{
				bonus: optionalHundredths,
				bonusLabel: text,
				advance: optionalHundredths,
				expenses: optionalHundredths,
				transport: optionalHundredths,
				note: text
			},
			data
		);
		await saveExtras(employee.id, month, {
			bonusCents: input.bonus,
			bonusLabel: input.bonusLabel.slice(0, 190),
			advanceCents: input.advance,
			expensesCents: input.expenses,
			transportCents: input.transport,
			note: input.note
		});
		redirectWith(cookies, path, 'Fiche complétée.');
	})
};
