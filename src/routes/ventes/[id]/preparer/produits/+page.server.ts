import { redirect } from '@sveltejs/kit';
import { canEstimateCosts } from '#lib/server/access';
import { BusinessError } from '#lib/server/errors';
import { action, parse } from '#lib/server/forms';
import { readLineRows, readLines, withoutRow } from '#lib/server/sale-form';
import { draftQuote, stepsState } from '#lib/server/quote-steps';
import { getProduct, keepAsProduct, listProducts } from '#lib/server/services/products';
import { setDraftLines } from '#lib/server/services/sales';
import { axisChoices } from '#lib/server/services/axis';
import { z } from 'zod';

export const load = async ({ params, locals }) => {
	const sale = await draftQuote(params.id);
	return {
		sale: { id: sale.id, subject: sale.subject, client: sale.contact.name },
		lines: sale.lines.map(
			({ designation, quantityHundredths, unit, unitPriceCents, axisValueId }) => ({
				designation,
				quantityHundredths,
				unit,
				unitPriceCents,
				axisValueId
			})
		),
		axis: await axisChoices(),
		discountBasisPoints: sale.discountBasisPoints,
		done: stepsState(sale),
		costingStep: canEstimateCosts(locals.user),
		products: await listProducts(true)
	};
};

export const actions = {
	next: action(async (data, { params, locals }) => {
		await draftQuote(params.id);
		await setDraftLines(Number(params.id), readLines(data));
		redirect(
			303,
			`/ventes/${params.id}/preparer/${canEstimateCosts(locals.user) ? 'couts' : 'prix'}`
		);
	}),
	save: action(async (data, { params }) => {
		await draftQuote(params.id);
		await setDraftLines(Number(params.id), readLines(data));
		return { done: 'Produits enregistrés.' };
	}),
	addProduct: action(async (data, { params }) => {
		await draftQuote(params.id);
		const { product } = parse({ product: z.coerce.number().int().positive() }, data);
		const chosen = await getProduct(product);
		if (!chosen) throw new BusinessError('Ce produit n’existe plus.');
		await setDraftLines(Number(params.id), [
			...readLines(data),
			{
				designation: chosen.name,
				quantityHundredths: 100,
				unit: chosen.unit,
				unitPriceCents: chosen.unitPriceCents
			}
		]);
		return { done: `« ${chosen.name} » ajouté au devis.` };
	}),
	keep: action(async (data, { params }) => {
		await draftQuote(params.id);
		const { keep } = parse({ keep: z.coerce.number().int().min(0) }, data);
		const rows = readLineRows(data);
		const line = rows.find((row) => row.row === keep);
		if (!line) throw new BusinessError('Remplissez d’abord la ligne à garder.');
		await setDraftLines(Number(params.id), rows.map(withoutRow));
		const result = await keepAsProduct({
			name: line.designation,
			unit: line.unit,
			unitPriceCents: line.unitPriceCents
		});
		return {
			done:
				result === 'created'
					? `« ${line.designation} » ajouté aux produits.`
					: `Le produit « ${line.designation} » a pris ce prix et cette unité.`
		};
	})
};
