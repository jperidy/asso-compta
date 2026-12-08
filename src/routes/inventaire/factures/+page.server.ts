import { error } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action, optionalId, parse, text } from '#lib/server/forms';
import { equipmentOr404 } from '#lib/server/inventory-page';
import { readLink } from '#lib/server/inventory-form';
import { attachInvoice, linkTarget, searchInvoices } from '#lib/server/services/inventory';
import { BusinessError } from '#lib/server/errors';

/** What the search is for: "valeur-12", "journal-3", "fiche-7" or nothing yet */
function readPurpose(pour: string) {
	const [, kind, id] = /^(valeur|journal|fiche)-(\d+)$/.exec(pour) ?? [];
	return { kind: kind as 'valeur' | 'journal' | 'fiche' | undefined, id: Number(id) };
}

const record = (id: number | null) => (id ? `/inventaire/${id}` : '/inventaire/valeurs');

export const load = async ({ url }) => {
	const pour = url.searchParams.get('pour') ?? '';
	const { kind, id } = readPurpose(pour);
	const retour = Number(url.searchParams.get('retour')) || null;
	const query = url.searchParams.get('q') ?? '';
	const year = Number(url.searchParams.get('annee')) || undefined;

	let target = null;
	let equipmentId = null;
	if (kind === 'fiche') equipmentId = (await equipmentOr404(String(id))).id;
	else if (kind) {
		target = await linkTarget({ kind, id });
		if (!target) error(404, 'La ligne à rattacher n’existe plus.');
		equipmentId = retour ?? target.equipmentId;
	}

	return {
		pour,
		retour,
		query,
		year,
		target,
		equipmentId,
		back: record(equipmentId),
		...(await searchInvoices({ query, year, amountCents: target?.amountCents }))
	};
};

export const actions = {
	link: action(async (data, { cookies }) => {
		const { pour, retour } = parse({ pour: text, retour: optionalId }, data);
		const { kind, id } = readPurpose(pour);
		if (!kind || kind === 'fiche') throw new BusinessError('Rien à rattacher.');
		const target = await linkTarget({ kind, id });
		await attachInvoice({ kind, id }, readLink(data));
		redirectWith(cookies, record(retour ?? target!.equipmentId), 'Facture rattachée.');
	})
};
