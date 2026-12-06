import { error } from '@sveltejs/kit';
import { getCosting, getSale } from './services/sales';

export async function draftQuote(id: string) {
	const sale = await getSale(Number(id));
	if (!sale || sale.kind !== 'QUOTE' || sale.status !== 'DRAFT') error(404, 'Devis introuvable.');
	return { ...sale, hasCosting: (await getCosting(sale.id)) !== null };
}

export const stepsState = (sale: { hasCosting: boolean; lines: unknown[] }) => ({
	couts: sale.hasCosting,
	produits: sale.lines.length > 0
});
