import { action, optionalCount, parse, text } from '#lib/server/forms';
import { redirectWith } from '#lib/server/flash';
import { readEquipment, readInitialValue } from '#lib/server/inventory-form';
import { createEquipment, formChoices, linkedInvoice } from '#lib/server/services/inventory';

export const load = async ({ url }) => {
	const purchaseId = Number(url.searchParams.get('depense')) || null;
	return {
		...(await formChoices()),
		invoice: await linkedInvoice({ purchaseId, transactionId: null })
	};
};

export const actions = {
	default: action(async (data, { cookies }) => {
		const { count, tracking } = parse({ count: optionalCount, tracking: text }, data);
		const batch = tracking === 'batch';
		const equipment = { ...readEquipment(data), quantity: batch ? (count ?? 1) : 1 };
		const { ids, lineId } = await createEquipment(equipment, {
			count: batch ? 1 : (count ?? 1),
			value: readInitialValue(data, equipment)
		});
		if (data.get('next') === 'search') {
			const search = new URLSearchParams(
				lineId ? { pour: `valeur-${lineId}`, retour: String(ids[0]) } : { pour: `fiche-${ids[0]}` }
			);
			redirectWith(cookies, `/inventaire/factures?${search}`, 'Fiche créée.');
		}
		redirectWith(
			cookies,
			ids.length > 1 ? '/inventaire' : `/inventaire/${ids[0]}`,
			ids.length > 1 ? `${ids.length} fiches créées.` : 'Fiche créée.'
		);
	})
};
