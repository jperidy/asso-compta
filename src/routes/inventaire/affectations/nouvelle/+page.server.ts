import { z } from 'zod';
import { kindNames, readTarget, targetKey } from '#lib/domain/allocation';
import { capped } from '#lib/server/services/allocation-room';
import { db } from '#lib/server/db';
import { afterLine } from '#lib/server/line-flow';
import { BusinessError } from '#lib/server/errors';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, hundredths, optionalId, parse, text } from '#lib/server/forms';
import {
	allocationTargets,
	candidates,
	createAllocation,
	equipmentCategories,
	groupChoices,
	sourceInfo
} from '#lib/server/services/allocations';
import { formChoices } from '#lib/server/services/inventory';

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
	// Coming from a line of the expense: its amount, or what is left of the nature if that is less
	const ligne = number('ligne');
	let suggestedCents = info?.remainingCents ?? 0;
	let lineLabel = '';
	if (info && ligne && source.purchaseId) {
		const line = await db().purchaseLine.findFirst({
			where: { purchaseId: source.purchaseId, position: ligne, categoryId: source.categoryId }
		});
		if (line) {
			suggestedCents = capped(line.amountCents, info.remainingCents);
			lineLabel = line.label;
		}
	}
	const targets = await allocationTargets();
	const { equipment } = await formChoices();
	return {
		step: 'form' as const,
		source,
		info,
		problem,
		ligne,
		lineLabel,
		suggestedCents,
		targetOptions: targets.flatMap((group) =>
			group.items.map((item): [string, string] => [
				targetKey(group.kind, item.id),
				`${kindNames[group.kind]} : ${item.name}`
			])
		),
		target,
		equipment: equipment.filter((item) => item.state !== 'DISPOSED'),
		groups: await groupChoices(),
		categories: source.transactionId ? categories.map((c) => ({ id: c.id, label: c.label })) : []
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
			mode: input.mode,
			picked: data.getAll('equipment').map(Number)
		});
		redirectWith(
			cookies,
			await afterLine(data, cameFrom(data, `/inventaire/affectations/${id}`)),
			'Dépense rattachée.'
		);
	})
};
