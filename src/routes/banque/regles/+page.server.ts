import { matchesSearch } from '#lib/domain/bank';
import * as bank from '#lib/server/services/bank';

export const load = async ({ url }) => {
	const rules = await bank.listRules();
	const search = url.searchParams.get('q') ?? '';
	return {
		search,
		rules: search
			? rules.filter((r) =>
					matchesSearch(
						`${r.pattern} ${r.category?.label ?? ''} ${r.accountCode} ${r.budgetLine?.name ?? ''}`,
						search
					)
				)
			: rules
	};
};
