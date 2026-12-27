/** A bar that slides sideways opens on its current item: `key` changes with that item */
export const showCurrent = (key: unknown) => (bar: HTMLElement) => {
	void key;
	const current = bar.querySelector('[aria-current]');
	if (!current) return;
	bar.scrollLeft += current.getBoundingClientRect().left - bar.getBoundingClientRect().left - 16;
};
