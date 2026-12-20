const interactive =
	'a, button, input, select, textarea, label, summary, [role="button"], [contenteditable]';

/**
 * The link a click on a table row should follow: the one in its first cell, like the name of a
 * record. The link stays the way in for keyboards and screen readers; the row only widens the target.
 */
export function rowLink(target: EventTarget | null) {
	if (!(target instanceof Element) || target.closest(interactive)) return null;
	const row = target.closest('main tbody tr');
	if (!(row instanceof HTMLTableRowElement) || row.dataset.rowLink === 'off') return null;
	// Someone selecting text in a cell is not asking to leave
	if (getSelection()?.toString()) return null;
	const link = row.cells[0]?.querySelector('a[href]');
	if (
		!(link instanceof HTMLAnchorElement) ||
		link.target ||
		link.download ||
		link.hasAttribute('data-sveltekit-reload') ||
		!/^https?:$/.test(link.protocol) ||
		link.origin !== location.origin
	) {
		return null;
	}
	return link;
}
