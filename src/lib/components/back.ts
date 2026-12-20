import { afterNavigate } from '$app/navigation';

/** The pages left by a link or a form, most recent last: what "back" means for the application */
const left: string[] = [];

const key = (url: URL) => `${url.pathname}${url.search}`;

/**
 * Remembers where the user comes from. Called once, by the root layout.
 * A browser back (negative delta) forgets the pages it undoes.
 */
export function trackPages() {
	afterNavigate((navigation) => {
		const { from } = navigation;
		if (!from) return;
		if (navigation.type === 'popstate') {
			if (navigation.delta < 0) left.splice(navigation.delta);
			return;
		}
		// The same page with other parameters (a filter, a year) or sent back to itself by a form has
		// not been left: some of these replace their history entry, so none is a page to come back to
		if (from.url.pathname === navigation.to!.url.pathname) return;
		left.push(key(from.url));
		if (left.length > 30) left.shift();
	});
}

/** True when the address is the page the user just left: the way back, whatever the button says */
export function isPreviousPage(address: string) {
	const url = new URL(address, location.href);
	return (
		url.origin === location.origin &&
		key(url) !== `${location.pathname}${location.search}` &&
		left.at(-1) === key(url)
	);
}

/**
 * Goes back in the history rather than forward to the same address: the browser then restores the
 * scroll position the user had left. Returns false when this is not the previous page.
 */
export function goBackTo(address: string) {
	if (!isPreviousPage(address)) return false;
	history.back();
	return true;
}
