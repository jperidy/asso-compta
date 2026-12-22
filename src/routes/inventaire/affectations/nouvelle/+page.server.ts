import { z } from 'zod';
import { readTarget } from '#lib/domain/allocation';
import { BusinessError } from '#lib/server/errors';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, hundredths, optionalId, parse, text } from '#lib/server/forms';
import {
	allocationTargets,
	candidates,
	createAllocation,
	equipmentCategories,
	sourceInfo
} from '#lib/server/services/allocations';

export const load = async ({ url }) => {
	const number = (name: string) => Number(url.searchParams.get(name)) || null;
	const source = {
		purchaseId: number('depense'),
		transactionId: number('mouvement'),
		categoryId: number('categorie') ?? 0
	};
	const target = url.searchParams.get('cible') ?? '';
	const search = url.searchParams.get('q') ?? '';
	const chosen = Boolean(source.purchaseId || source.transactionId);
	if (!chosen) {
		return { step: 'choose' as const, search, target, found: await candidates(search) };
	}
	const categories = await equipmentCategories();
	if (!source.categoryId) source.categoryId = categories[0]?.id ?? 0;
	let info: Awaited<ReturnType<typeof sourceInfo>> | null = null;
	let problem = '';
	try {
		info = await sourceInfo(source);
	} catch (error) {
		if (!(error instanceof BusinessError)) throw error;
		problem = error.message;
	}
	return {
		step: 'form' as const,
		source,
		info,
		problem,
		target,
		categories: source.transactionId ? categories.map((c) => ({ id: c.id, label: c.label })) : [],
		targets: await allocationTargets()
	};
};

export const actions = {
	default: action(async (data, { cookies }) => {
		const input = parse(
			{
				purchaseId: optionalId,
				transactionId: optionalId,
				categoryId: z.coerce.number().int().positive('Faites un choix.'),
				target: z.string().min(1, 'Choisissez une cible.'),
				mode: z.enum(['equal', 'value']),
				label: text
			},
			data
		);
		const target = readTarget(input.target);
		if (!target) throw new BusinessError('Choisissez une cible.');
		const { amount: amountCents } = parse({ amount: hundredths }, data);
		const id = await createAllocation({
			purchaseId: input.purchaseId,
			transactionId: input.transactionId,
			categoryId: input.categoryId,
			amountCents,
			label: input.label,
			targetKind: target.kind,
			targetId: target.id,
			mode: input.mode
		});
		redirectWith(cookies, cameFrom(data, `/inventaire/affectations/${id}`), 'Dépense affectée.');
	})
};
