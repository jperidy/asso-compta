import type { Cookies } from '@sveltejs/kit';

const name = 'operations';
const path = '/banque/operations';

/** Remembers the filters, to come back to the same list after handling an operation */
export const rememberList = (cookies: Cookies, search: string) =>
	cookies.set(name, search, { path, maxAge: 60 * 60 * 12 });

export const listPath = (cookies: Cookies) => `${path}${cookies.get(name) ?? '?etat=a-traiter'}`;
