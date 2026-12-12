import { db } from '../db';
import { BusinessError } from '../errors';
import { attach, checkPhoto } from './attachments';

export interface ProductInput {
	name: string;
	unit: string;
	unitPriceCents: number;
	atCounter?: boolean;
}

export const listProducts = (activeOnly = false) =>
	db().product.findMany({
		where: activeOnly ? { active: true } : undefined,
		orderBy: [{ active: 'desc' }, { name: 'asc' }]
	});

const photo = { attachments: { where: { isPhoto: true }, select: { id: true } } } as const;

const withPhoto = <T extends { attachments: { id: number }[] }>({
	attachments,
	...product
}: T) => ({
	...product,
	photoId: attachments[0]?.id ?? null
});

/** What the till offers, or with `all` the whole catalogue, those on sale first */
export async function tillProducts({ all = false } = {}) {
	const products = await db().product.findMany({
		where: all ? undefined : { atCounter: true },
		include: photo,
		orderBy: [{ atCounter: 'desc' }, { name: 'asc' }]
	});
	return products.map(withPhoto);
}

export async function getProduct(id: number) {
	const product = await db().product.findUnique({ where: { id }, include: photo });
	return product && withPhoto(product);
}

async function ensureFree(name: string, id?: number) {
	const other = await db().product.findUnique({ where: { name } });
	if (other && other.id !== id) throw new BusinessError('Un produit porte déjà ce nom.');
}

/** One picture per product: the new one takes the place of the former one */
async function setPhoto(productId: number, file: File) {
	const saved = await attach({ productId }, file, { isPhoto: true });
	await db().attachment.deleteMany({ where: { productId, id: { not: saved.id } } });
}

export async function createProduct(input: ProductInput & { active?: boolean }, picture?: File) {
	await ensureFree(input.name);
	// Refused before anything is saved, so that the form can simply be sent again
	if (picture) await checkPhoto(picture);
	const product = await db().product.create({ data: input });
	if (picture) await setPhoto(product.id, picture);
	return product;
}

export async function updateProduct(
	id: number,
	input: ProductInput & { active: boolean },
	picture?: File
) {
	await ensureFree(input.name, id);
	if (picture) await checkPhoto(picture);
	await db().product.update({ where: { id }, data: input });
	if (picture) await setPhoto(id, picture);
}

export async function removeProductPhoto(productId: number) {
	await db().attachment.deleteMany({ where: { productId } });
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
