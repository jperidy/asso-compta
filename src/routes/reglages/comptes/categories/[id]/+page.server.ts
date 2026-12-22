import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { topics } from '#lib/domain/assistant';
import { db } from '#lib/server/db';
import { redirectWith } from '#lib/server/flash';
import { action, checkbox, parse, required, text } from '#lib/server/forms';
import * as directory from '#lib/server/services/directory';

export const load = async ({ params }) => {
	const category =
		params.id === 'nouvelle'
			? null
			: await db().category.findUnique({ where: { id: Number(params.id) || 0 } });
	if (!category && params.id !== 'nouvelle') error(404, 'Catégorie introuvable.');
	return { category, accounts: await directory.listAccounts() };
};

export const actions = {
	saveCategory: action(async (data, { params, cookies }) => {
		const category = params.id === 'nouvelle' ? undefined : Number(params.id);
		const input = parse(
			{
				label: required,
				kind: z.enum(['EXPENSE', 'INCOME']),
				accountCode: required,
				newAccountLabel: text,
				explanation: text,
				keywords: text,
				topic: z.enum(Object.keys(topics) as [string, ...string[]]),
				onEquipment: checkbox,
				active: checkbox
			},
			data
		);
		await directory.saveCategory({ ...input, active: category ? input.active : true }, category);
		redirectWith(
			cookies,
			'/reglages/comptes',
			category ? 'Catégorie modifiée.' : 'Catégorie ajoutée.'
		);
	})
};
