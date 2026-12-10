import { today } from '#lib/domain/dates';
import { monthEnds } from '#lib/domain/lock';
import { action, text } from '#lib/server/forms';
import { lockedUntil, setLock } from '#lib/server/services/period';
import { recentActivity } from '#lib/server/services/activity';

export const load = async () => {
	const current = await lockedUntil();
	const [lastMonth] = monthEnds(today(), 2);
	return {
		current,
		options: monthEnds(lastMonth!, 36).reverse(),
		activity: (await recentActivity(30)).filter((row) => row.entityType === 'PERIOD')
	};
};

export const actions = {
	lock: action(async (data) => {
		await setLock(text.parse(data.get('date') ?? ''), text.parse(data.get('reason') ?? ''));
		return { done: 'Période verrouillée.' };
	}),
	unlock: action(async (data) => {
		await setLock('', text.parse(data.get('reason') ?? ''));
		return { done: 'Verrou retiré.' };
	})
};
