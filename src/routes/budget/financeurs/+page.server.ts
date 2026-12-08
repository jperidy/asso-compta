import * as budget from '#lib/server/services/budget';

export const load = async () => ({
	funders: await budget.listFunders(),
	unknown: await budget.unknownSubsidies()
});
