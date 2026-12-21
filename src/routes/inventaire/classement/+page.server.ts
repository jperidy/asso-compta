import { classification, looseEquipment } from '#lib/server/services/inventory';

export const load = async () => {
	const categories = await classification();
	const loose = await looseEquipment(
		categories.filter((category) => !category.fleets.length).map((category) => category.id)
	);
	return {
		categories: categories.map((category) => ({
			...category,
			loose: loose.filter((item) => item.categoryId === category.id)
		}))
	};
};
