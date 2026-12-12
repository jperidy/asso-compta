import { today } from '#lib/domain/dates';
import { operationStatus } from '#lib/domain/inventory';
import { operations } from '#lib/server/services/inventory';

export const load = async () => {
	const now = today();
	const all = await operations();
	const of = (status: string) => all.filter((each) => operationStatus(each.date, now) === status);
	return {
		today: now,
		sections: [
			{ title: 'En retard', operations: of('late') },
			{ title: 'Dans les 30 prochains jours', operations: of('soon') },
			{ title: 'Plus tard', operations: of('later') }
		].filter((section) => section.operations.length)
	};
};
