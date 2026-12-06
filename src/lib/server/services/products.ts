import { db } from '../db';
import { BusinessError } from '../errors';

export interface ProductInput {
	name: string;
	unit: string;
	unitPriceCents: number;
}

export const listProducts = (activeOnly = false) =>
	db().product.findMany({
		where: activeOnly ? { active: true } : undefined,
		orderBy: [{ active: 'desc' }, { name: 'asc' }]
	});

export const getProduct = (id: number) => db().product.findUnique({ where: { id } });

async function ensureFree(name: string, id?: number) {
	const other = await db().product.findUnique({ where: { name } });
	if (other && other.id !== id) throw new BusinessError('Un produit porte déjà ce nom.');
}

export async function createProduct(input: ProductInput) {
	await ensureFree(input.name);
	return db().product.create({ data: input });
}

export async function updateProduct(id: number, input: ProductInput & { active: boolean }) {
	await ensureFree(input.name, id);
	await db().product.update({ where: { id }, data: input });
}

/** Keeps a line of a quote for later: a product of the same name takes the new unit and price */
export async function keepAsProduct(input: ProductInput) {
	const existing = await db().product.findUnique({ where: { name: input.name } });
	if (!existing) {
		await db().product.create({ data: input });
		return 'created' as const;
	}
	await db().product.update({ where: { id: existing.id }, data: { ...input, active: true } });
	return 'updated' as const;
}

export const deleteProduct = (id: number) => db().product.delete({ where: { id } });
