import { z } from 'zod';
import { matchesText } from '#lib/domain/search';
import { topics } from '#lib/domain/assistant';
import { db } from '#lib/server/db';
import { action, checkbox, optionalId, parse, required, text } from '#lib/server/forms';
import * as directory from '#lib/server/services/directory';

export const load = async ({ url }) => {
	const search = url.searchParams.get('q') ?? '';
	const kind = url.searchParams.get('type') ?? '';
	const categories = await db().category.findMany({ orderBy: [{ kind: 'asc' }, { label: 'asc' }] });
	return {
		editing: Number(url.searchParams.get('modifier')) || null,
		allCategories: categories,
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
	addAccount: action(async (data) => {
		const { code, label } = parse({ code: required, label: required }, data);
		await directory.addAccount(code, label);
		return { done: 'Compte ajouté.' };
	}),
	toggleAccount: action(async (data) => {
		const { code, active } = parse({ code: required, active: z.enum(['yes', 'no']) }, data);
		await directory.setAccountActive(code, active === 'yes');
		return { done: 'Compte mis à jour.' };
	}),
	saveCategory: action(async (data) => {
		const { category, ...input } = parse(
			{
				category: optionalId,
				label: required,
				kind: z.enum(['EXPENSE', 'INCOME']),
				accountCode: required,
				newAccountLabel: text,
				explanation: text,
				keywords: text,
				topic: z.enum(Object.keys(topics) as [string, ...string[]]),
				active: checkbox
			},
			data
		);
		await directory.saveCategory(
			{ ...input, active: category ? input.active : true },
			category ?? undefined
		);
		return { done: category ? 'Catégorie modifiée.' : 'Catégorie ajoutée.' };
	})
};
