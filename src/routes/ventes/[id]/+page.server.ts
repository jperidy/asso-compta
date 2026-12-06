import { error, redirect } from '@sveltejs/kit';
import { canEstimateCosts } from '#lib/server/access';
import { costingData, readCosting } from '#lib/server/costing-page';
import { BusinessError } from '#lib/server/errors';
import { action, files, parse, pastDate, paymentMethod } from '#lib/server/forms';
import { attach } from '#lib/server/services/attachments';
import {
	answerQuote,
	cancelInvoice,
	deleteDraft,
	getSale,
	invoiceFromQuote,
	issue,
	payInvoice,
	saveCosting,
	unpayInvoice
} from '#lib/server/services/sales';

export const load = async ({ params, locals }) => {
	const sale = await getSale(Number(params.id));
	if (!sale) error(404, 'Document introuvable.');
	const internal = canEstimateCosts(locals.user?.role) && sale.kind === 'QUOTE';
	return {
		sale: { ...sale, issuedSnapshot: null },
		costing: internal ? await costingData(sale.id) : null
	};
};

export const actions = {
	issue: action(async (_, { params }) => {
		await issue(Number(params.id));
		return { done: 'Document validé et numéroté.' };
	}),
	delete: action(async (_, { params }) => {
		const sale = await getSale(Number(params.id));
		await deleteDraft(Number(params.id));
		redirect(303, `/ventes?type=${sale?.kind === 'QUOTE' ? 'devis' : 'factures'}`);
	}),
	accept: action(async (_, { params }) => {
		await answerQuote(Number(params.id), true);
		return { done: 'Devis accepté.' };
	}),
	refuse: action(async (_, { params }) => {
		await answerQuote(Number(params.id), false);
		return { done: 'Devis refusé.' };
	}),
	invoice: action(async (_, { params }) => {
		const invoice = await invoiceFromQuote(Number(params.id));
		redirect(303, `/ventes/${invoice.id}`);
	}),
	pay: action(async (data, { params }) => {
		await payInvoice(Number(params.id), parse({ paymentDate: pastDate, paymentMethod }, data));
		return { done: 'Règlement enregistré.' };
	}),
	unpay: action(async (_, { params }) => {
		await unpayInvoice(Number(params.id));
		return { done: 'Règlement annulé.' };
	}),
	creditNote: action(async (_, { params }) => {
		const creditNote = await cancelInvoice(Number(params.id));
		redirect(303, `/ventes/${creditNote.id}`);
	}),
	costing: action(async (data, { params, locals }) => {
		if (!canEstimateCosts(locals.user?.role))
			error(403, 'Profil sans accès à l’estimation des coûts.');
		await saveCosting(Number(params.id), await readCosting(data));
		return { done: 'Prix minimum recalculé.' };
	}),
	attach: action(async (data, { params }) => {
		const list = files(data);
		if (!list.length) throw new BusinessError('Choisissez un fichier.');
		for (const file of list) await attach({ salesDocumentId: Number(params.id) }, file);
		return { done: 'Fichier ajouté.' };
	})
};
