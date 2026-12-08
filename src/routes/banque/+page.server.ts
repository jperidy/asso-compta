import { addDays, today } from '#lib/domain/dates';
import * as bank from '#lib/server/services/bank';

export const load = async () => ({
	...(await bank.overview()),
	openCount: await bank.countOpen(),
	staleBefore: addDays(today(), -31)
});
