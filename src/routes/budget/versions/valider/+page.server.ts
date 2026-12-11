import { today } from '#lib/domain/dates';
import { redirectWith } from '#lib/server/flash';
import { action, date, id, parse, required, text } from '#lib/server/forms';
import { validateBudget } from '#lib/server/services/budget-versions';

export const load = () => ({ year: new Date().getFullYear(), today: today() });

export const actions = {
	default: action(async (data, { cookies }) => {
		const input = parse({ year: id, name: required, validatedOn: date, body: text }, data);
		const version = await validateBudget(input);
		redirectWith(cookies, `/budget/versions/${version.id}`, 'Budget validé.');
	})
};
