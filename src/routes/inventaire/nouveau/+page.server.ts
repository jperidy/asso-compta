import { action, cameFrom, optionalCount, parse, text } from '#lib/server/forms';
import { redirectWith } from '#lib/server/flash';
import { readEquipment, readInitialValue } from '#lib/server/inventory-form';
import {
	classChoices,
	createEquipment,
	formChoices,
	linkedInvoice
} from '#lib/server/services/inventory';
import { assemblyOr404 } from '#lib/server/inventory-page';

export const load = async ({ url }) => {
	const purchaseId = Number(url.searchParams.get('depense')) || null;
	const assemblyId = Number(url.searchParams.get('dans')) || null;
	const assembly = assemblyId ? await assemblyOr404(assemblyId) : null;
	return {
		...(await formChoices()),
		classes: await classChoices(),
		classement: url.searchParams.get('classement') ?? '',
		object: assembly && { id: assembly.id, name: assembly.name },
		invoice: await linkedInvoice(
			{ purchaseId, transactionId: null },
			Number(url.searchParams.get('ligne')) || undefined
		)
	};
};

export const actions = {
	default: action(async (data, { cookies, url }) => {
		const assemblyId = Number(url.searchParams.get('dans')) || undefined;
		const { count, tracking } = parse({ count: optionalCount, tracking: text }, data);
		const batch = tracking === 'batch';
		const equipment = { ...readEquipment(data), quantity: batch ? (count ?? 1) : 1 };
		const { ids, lineId } = await createEquipment(equipment, {
			count: batch ? 1 : (count ?? 1),
			value: readInitialValue(data, equipment),
			assemblyId
		});
		if (data.get('next') === 'search') {
			const search = new URLSearchParams(
				lineId ? { pour: `valeur-${lineId}`, retour: String(ids[0]) } : { pour: `fiche-${ids[0]}` }
			);
			redirectWith(cookies, `/inventaire/factures?${search}`, 'Fiche créée.');
		}
		const list = assemblyId ? `/inventaire/ensembles/${assemblyId}` : '/inventaire/materiel';
		// A form which sent us here waits for the new record: « eNEW » stands for it
		const back = cameFrom(data, ids.length > 1 || assemblyId ? list : `/inventaire/${ids[0]}`);
		redirectWith(
			cookies,
			back.replace('cible=eNEW', `cible=e${ids[0]}`),
			ids.length > 1 ? `${ids.length} fiches créées.` : 'Fiche créée.'
		);
	})
};
