import { page } from '$app/state';
import { localPath, originParam, withOrigin } from '#lib/domain/navigation';

/** Where the user came from when starting this task, if it was from a list or the dashboard */
export const origin = () => localPath(page.url.searchParams.get(originParam));

/** The link to a page of the same task: it brings the user back to the same place at the end */
export const carry = (href: string) => withOrigin(href, origin());

/** The current page, as a list that its rows can point back to */
export const here = () => `${page.url.pathname}${page.url.search}`;
