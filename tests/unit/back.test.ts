import { beforeEach, describe, expect, it, vi } from 'vitest';

type Navigation = {
	from: { url: URL } | null;
	to: { url: URL };
	type: string;
	delta?: number;
};

let notify: (navigation: Navigation) => void = () => {};
vi.mock('$app/navigation', () => ({
	afterNavigate: (callback: typeof notify) => {
		notify = callback;
	}
}));

const url = (path: string) => new URL(path, 'http://app.test');
let history: { back: ReturnType<typeof vi.fn> };
const go = (from: string, to: string, type = 'link') =>
	notify({ from: { url: url(from) }, to: { url: url(to) }, type });
const back = (from: string, to: string) =>
	notify({ from: { url: url(from) }, to: { url: url(to) }, type: 'popstate', delta: -1 });

let module: typeof import('#lib/components/back');

beforeEach(async () => {
	vi.resetModules();
	history = { back: vi.fn() };
	vi.stubGlobal('history', history);
	module = await import('#lib/components/back');
	module.trackPages();
	notify({ from: null, to: { url: url('/') }, type: 'enter' });
});

const at = (path: string) => {
	const { pathname, search } = url(path);
	vi.stubGlobal('location', { href: url(path).href, origin: 'http://app.test', pathname, search });
};

describe('going back to the page just left', () => {
	it('goes back in the history, hash and all, when the address is the previous page', () => {
		go('/budget/reste-prevu?annee=2026', '/budget/reste?poste=a');
		at('/budget/reste?poste=a');
		expect(module.goBackTo('/budget/reste-prevu?annee=2026#poste-3')).toBe(true);
		expect(history.back).toHaveBeenCalledOnce();
	});

	it('moves forward to any other address', () => {
		go('/budget/reste-prevu', '/budget/reste?poste=a');
		at('/budget/reste?poste=a');
		expect(module.goBackTo('/budget')).toBe(false);
		expect(module.goBackTo('https://elsewhere.test/budget/reste-prevu')).toBe(false);
		expect(history.back).not.toHaveBeenCalled();
	});

	it('forgets a page once the browser has gone back from it', () => {
		go('/liste', '/detail');
		back('/detail', '/liste');
		at('/liste');
		go('/liste', '/autre');
		at('/autre');
		expect(module.isPreviousPage('/detail')).toBe(false);
		expect(module.isPreviousPage('/liste')).toBe(true);
	});

	it('does not count a page that sends itself back as left', () => {
		go('/liste', '/detail');
		go('/detail', '/detail');
		at('/detail');
		expect(module.isPreviousPage('/liste')).toBe(true);
		go('/liste', '/liste', 'form');
		at('/liste');
		expect(module.isPreviousPage('/liste')).toBe(false);
	});

	it('ignores the same page with other parameters, like a filtered list', () => {
		go('/depenses', '/depenses?q=voile', 'goto');
		at('/depenses?q=voile');
		expect(module.isPreviousPage('/depenses')).toBe(false);
		go('/depenses?q=voile', '/depenses/3');
		at('/depenses/3');
		expect(module.isPreviousPage('/depenses?q=voile')).toBe(true);
	});

	it('never goes back to the page it is on', () => {
		go('/a', '/b');
		go('/b', '/a');
		at('/a');
		expect(module.goBackTo('/a')).toBe(false);
	});
});
