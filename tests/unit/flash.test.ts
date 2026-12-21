import type { Cookies } from '@sveltejs/kit';
import { describe, expect, it, vi } from 'vitest';
import { takeFlash } from '#lib/server/flash';

const cookiesWith = (value: string | undefined, remove = vi.fn()) =>
	({ get: () => value, delete: remove }) as unknown as Cookies;

describe('takeFlash', () => {
	it('gives the message once and removes its cookie', () => {
		const remove = vi.fn();
		expect(takeFlash(cookiesWith('Fiche créée.', remove))).toEqual({ done: 'Fiche créée.' });
		expect(remove).toHaveBeenCalledWith('flash', { path: '/' });
	});

	it('gives nothing without a message', () => {
		expect(takeFlash(cookiesWith(undefined))).toBeUndefined();
	});

	it('still gives the message when the response is already out and the cookie cannot go', () => {
		const refuse = vi.fn(() => {
			throw new Error('Cannot use `cookies.set(...)` after the response has been generated');
		});
		expect(takeFlash(cookiesWith('Fiche créée.', refuse))).toEqual({ done: 'Fiche créée.' });
	});
});
