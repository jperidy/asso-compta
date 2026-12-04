import { db } from './db';
import { BusinessError } from './errors';
import { listAccounts, listCategories } from './services/directory';

export async function targetChoices() {
	const [categories, chart] = await Promise.all([listCategories(), listAccounts()]);
	return { categories, chart: chart.filter((a) => a.active) };
}

/** Reads the value of the target list: a category, a usual account or a typed account number */
export async function resolveTarget(target: string, code: string) {
	const [type, value] = target.split(':');
	if (type === 'category') {
		const category = await db().category.findUnique({ where: { id: Number(value) } });
		if (category) return { categoryId: category.id, accountCode: category.accountCode };
	}
	if (type === 'account' && value) return { categoryId: null, accountCode: value };
	if (type === 'other' && code.trim()) return { categoryId: null, accountCode: code.trim() };
	throw new BusinessError('Choisissez une catégorie ou indiquez un numéro de compte.');
}
