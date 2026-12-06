import { describe, expect, it } from 'vitest';
import { matchesText } from '#lib/domain/search';

describe('matchesText', () => {
	it('needs every word, ignoring case and accents', () => {
		expect(matchesText('ecole mouette', 'École des Mouettes', null)).toBe(true);
		expect(matchesText('ecole port', 'École des Mouettes', 'Roscoff')).toBe(false);
		expect(matchesText('roscoff', 'École', 'Roscoff')).toBe(true);
	});

	it('keeps everything when nothing is typed', () => {
		expect(matchesText('  ', 'anything')).toBe(true);
	});
});
