import { redirect, type Cookies } from '@sveltejs/kit';

const name = 'flash';

/** Goes to another page and shows the confirmation there */
export function redirectWith(cookies: Cookies, path: string, done: string): never {
	cookies.set(name, done, { path: '/', maxAge: 60 });
	redirect(303, path);
}

export function takeFlash(cookies: Cookies) {
	const done = cookies.get(name);
	if (!done) return undefined;
	try {
		cookies.delete(name, { path: '/' });
	} catch {
		// The response is already out (another part of the request redirected): this load is not
		// used, and the cookie stays for the page that is, within its minute
	}
	return { done };
}
