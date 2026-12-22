import { redirect } from '@sveltejs/kit';
import { canEstimateCosts } from '#lib/server/access';
import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { saleOr404 } from '#lib/server/sale-page';
import {
	answerQuote,
	cancelInvoice,
	duplicateSale,
	invoiceFromQuote,
	issue
} from '#lib/server/services/sales';

export const load = async ({ params, locals }) => {
	const sale = await saleOr404(params.id);
	return {
		sale: { ...sale, issuedSnapshot: null },
		priceControl: canEstimateCosts(locals.user) && sale.kind === 'QUOTE'
	};
};

export const actions = {
	issue: action(async (_, { params }) => {
		await issue(Number(params.id));
		return { done: 'Document validé et numéroté.' };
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
	duplicate: action(async (_, { params, cookies }) => {
		const copy = await duplicateSale(Number(params.id));
		redirectWith(cookies, `/ventes/${copy.id}`, 'Brouillon créé à partir du document précédent.');
	}),
	creditNote: action(async (_, { params }) => {
		const creditNote = await cancelInvoice(Number(params.id));
		redirect(303, `/ventes/${creditNote.id}`);
	})
};
