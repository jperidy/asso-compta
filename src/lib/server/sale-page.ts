import { error } from '@sveltejs/kit';
import { getSale } from './services/sales';

export async function saleOr404(id: string) {
	const sale = await getSale(Number(id));
	if (!sale) error(404, 'Document introuvable.');
	return sale;
}

export const saleTitle = (sale: { number: string | null; externalRef: string | null }) =>
	sale.number ?? sale.externalRef ?? '(brouillon)';
