export const pageSize = 50;

/** One page of a list; a page number out of range falls back to the nearest one */
export function paginate<Item>(list: Item[], requested: number, size = pageSize) {
	const count = Math.max(1, Math.ceil(list.length / size));
	const page = Math.min(count, Math.max(1, Math.trunc(requested) || 1));
	return {
		items: list.slice((page - 1) * size, page * size),
		page,
		count,
		total: list.length,
		first: list.length ? (page - 1) * size + 1 : 0,
		last: Math.min(page * size, list.length)
	};
}
