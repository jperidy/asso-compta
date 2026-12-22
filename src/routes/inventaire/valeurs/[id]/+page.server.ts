import { error } from '@sveltejs/kit';
import { withOrigin } from '#lib/domain/navigation';
import { redirectWith } from '#lib/server/flash';
import { action, optionalId, parse } from '#lib/server/forms';
import { afterLine } from '#lib/server/line-flow';
import { readLine } from '#lib/server/inventory-form';
import { groupChoices } from '#lib/server/services/allocations';
import {
	deleteLine,
	formChoices,
	getLine,
	linkedInvoice,
	saveLine
} from '#lib/server/services/inventory';

const isNew = (id: string) => id === 'nouvelle';

export const load = async ({ params, url }) => {
	const line = isNew(params.id) ? null : await getLine(Number(params.id));
	if (!line && !isNew(params.id)) error(404, 'Valeur introuvable.');
	const choices = await formChoices();
	const from = {
		purchaseId: Number(url.searchParams.get('depense')) || null,
		transactionId: Number(url.searchParams.get('operation')) || null
	};
	const invoice = await linkedInvoice(
		line ?? from,
		Number(url.searchParams.get('ligne')) || undefined
	);
	const fiche = choices.equipment.find((e) => e.id === Number(url.searchParams.get('fiche')));
	return {
		line,
		invoice,
		ligne: Number(url.searchParams.get('ligne')) || null,
		selected: line?.shares.map((share) => share.equipmentId) ?? (fiche ? [fiche.id] : []),
		groups: await groupChoices(),
		back: fiche?.id ?? null,
		family: fiche?.category?.name ?? '',
		...choices
	};
};

const equipmentIds = (data: FormData) => data.getAll('equipment').map(Number);

/** The record the user came from, which a form action would otherwise forget */
const origin = (data: FormData) => parse({ back: optionalId }, data).back;

export const actions = {
	save: action(async (data, { params, cookies }) => {
		const ids = equipmentIds(data);
		const back = origin(data) ?? (ids.length === 1 ? ids[0] : null);
		const lineId = await saveLine(
			readLine(data),
			ids,
			isNew(params.id) ? undefined : Number(params.id)
		);
		if (data.get('next') === 'search') {
			const search = new URLSearchParams({ pour: `valeur-${lineId}`, retour: String(back ?? '') });
			redirectWith(cookies, `/inventaire/factures?${search}`, 'Valeur enregistrée.');
		}
		const done = await afterLine(data, back ? `/inventaire/${back}` : '/inventaire/valeurs');
		if (isNew(params.id) && ids.length > 1) {
			redirectWith(
				cookies,
				withOrigin(`/inventaire/valeurs/${lineId}/repartition`, done),
				'Valeur enregistrée, partagée à parts égales : ajustez la répartition si besoin.'
			);
		}
		redirectWith(cookies, done, 'Valeur enregistrée.');
	}),
	delete: action(async (data, { params, cookies }) => {
		const back = origin(data);
		await deleteLine(Number(params.id));
		redirectWith(
			cookies,
			back ? `/inventaire/${back}` : '/inventaire/valeurs',
			'Valeur supprimée.'
		);
	})
};
