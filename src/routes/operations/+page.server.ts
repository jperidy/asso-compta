import { matchesText } from '#lib/domain/search';
import * as operations from '#lib/server/services/operations';

export const load = async ({ url }) => {
	const search = url.searchParams.get('q') ?? '';
	return {
		search,
		operations: (await operations.listOperations()).filter((entry) =>
			matchesText(search, entry.label)
		)
	};
};
