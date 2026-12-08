import { z } from 'zod';
import { matchesText } from '#lib/domain/search';
import { db } from '#lib/server/db';
import { action, parse, required } from '#lib/server/forms';
import * as directory from '#lib/server/services/directory';

export const load = async ({ url }) => {
	const search = url.searchParams.get('q') ?? '';
	const kind = url.searchParams.get('type') ?? '';
	const categories = await db().category.findMany({ orderBy: [{ kind: 'asc' }, { label: 'asc' }] });
	return {
		categories: categories.filter(
			(c) =>
				(!kind || c.kind === kind) &&
				matchesText(search, c.label, c.accountCode, c.keywords, c.explanation)
		),
		search,
		kind,
		accounts: await directory.listAccounts()
	};
};

export const actions = {
	toggleAccount: action(async (data) => {
		const { code, active } = parse({ code: required, active: z.enum(['yes', 'no']) }, data);
		await directory.setAccountActive(code, active === 'yes');
		return { done: 'Compte mis à jour.' };
	})
};
