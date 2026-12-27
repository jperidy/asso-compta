import { canSee } from '#lib/domain/permissions';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, hundredths, parse, pastDate, text } from '#lib/server/forms';
import { cashBook, countCash } from '#lib/server/services/cash';

export const load = async () => ({ balanceCents: (await cashBook()).balanceCents });

const counted = hundredths.refine((value) => value >= 0, 'Le montant ne peut pas être négatif.');

export const actions = {
	default: action(async (data, { cookies, locals }) => {
		const input = parse({ date: pastDate, counted, note: text }, data);
		const count = await countCash({
			date: input.date,
			countedCents: input.counted,
			note: input.note
		});
		const same = count.countedCents === count.expectedCents;
		redirectWith(
			cookies,
			same
				? cameFrom(data, canSee(locals.user?.access, '/caisse') ? '/caisse' : '/comptoir/journee')
				: `/caisse/comptage/${count.id}`,
			same
				? 'Caisse comptée : aucun écart.'
				: 'Caisse comptée : un écart a été enregistré, vous pouvez le justifier.'
		);
	})
};
