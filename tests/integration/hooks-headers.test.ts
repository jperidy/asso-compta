import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { handle } from '../../src/hooks.server';
import { freshDatabase } from './setup';

vi.mock('$app/env', () => ({ building: false }));

let context: Awaited<ReturnType<typeof freshDatabase>>;
beforeAll(async () => {
	context = await freshDatabase();
});
afterAll(() => context.dispose());

const through = (answer: Response) =>
	handle({
		event: {
			cookies: { get: () => undefined, set: () => undefined },
			url: new URL('http://localhost/connexion'),
			request: new Request('http://localhost/connexion'),
			locals: {}
		},
		resolve: async () => answer
	} as unknown as Parameters<typeof handle>[0]);

describe('headers of every answer', () => {
	it('forbid keeping a page, unless the page says what may be kept', async () => {
		expect((await through(new Response('x'))).headers.get('cache-control')).toBe('no-store');
		const picture = new Response('x', { headers: { 'cache-control': 'private, no-cache' } });
		expect((await through(picture)).headers.get('cache-control')).toBe('private, no-cache');
	});

	it('always keep the others', async () => {
		const { headers } = await through(new Response('x'));
		expect(headers.get('x-frame-options')).toBe('SAMEORIGIN');
		expect(headers.get('x-content-type-options')).toBe('nosniff');
		expect(headers.get('x-robots-tag')).toBe('noindex, nofollow');
	});
});
