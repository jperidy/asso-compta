import { error } from '@sveltejs/kit';
import { action, files, id, parse, pastDate, paymentMethod, text } from '#lib/server/forms';
import { BusinessError } from '#lib/server/errors';
import { readPurchase } from '#lib/server/purchase-form';
import { purchaseOptions } from '#lib/server/purchase-page';
import { operationsFor, reconcile, undo } from '#lib/server/services/bank';
import { attach } from '#lib/server/services/attachments';
import {
	cancelPurchase,
	getPurchase,
	payPurchase,
	unpayPurchase,
	updatePurchase
} from '#lib/server/services/purchases';

export const load = async ({ params, url }) => {
	const purchase = await getPurchase(Number(params.id));
	if (!purchase) error(404, 'Dépense introuvable.');
	const search = url.searchParams.get('recherche') ?? '';
	return {
		purchase,
		bank: await operationsFor(purchase, search),
		search,
		fileRejected: url.searchParams.has('fichier-refuse'),
		...(await purchaseOptions())
	};
};

export const actions = {
	update: action(async (data, { params }) => {
		await updatePurchase(Number(params.id), await readPurchase(data));
		return { done: 'Dépense mise à jour.' };
	}),
	pay: action(async (data, { params }) => {
		await payPurchase(
			Number(params.id),
			parse({ paymentDate: pastDate, paymentMethod, paymentReference: text }, data)
		);
		return { done: 'Paiement enregistré.' };
	}),
	link: action(async (data, { params }) => {
		const { line } = parse({ line: id }, data);
		await reconcile(line, [`purchase:${Number(params.id)}`], true);
		return { done: 'Dépense justifiée par l’opération bancaire.' };
	}),
	unlink: action(async (data) => {
		const { line } = parse({ line: id }, data);
		await undo(line);
		return { done: 'Association annulée.' };
	}),
	unpay: action(async (_, { params }) => {
		await unpayPurchase(Number(params.id));
		return { done: 'Paiement annulé.' };
	}),
	cancel: action(async (_, { params }) => {
		await cancelPurchase(Number(params.id));
		return { done: 'Dépense annulée.' };
	}),
	attach: action(async (data, { params }) => {
		const list = files(data);
		if (!list.length) throw new BusinessError('Choisissez un fichier.');
		for (const file of list) await attach({ purchaseId: Number(params.id) }, file);
		return { done: 'Justificatif ajouté.' };
	})
};
