import { classification, looseAssemblies, looseEquipment } from '#lib/server/services/inventory';

export const load = async () => {
	const categories = await classification();
	const alone = categories
		.filter((category) => !category.fleets.length)
		.map((category) => category.id);
	const [loose, assemblies] = await Promise.all([looseEquipment(alone), looseAssemblies(alone)]);
	return {
		categories: categories.map((category) => ({
			...category,
			loose: loose.filter((item) => item.categoryId === category.id),
			assemblies: assemblies.filter((item) => item.categoryId === category.id)
		}))
	};
};
