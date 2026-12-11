import { describe, expect, it } from 'vitest';
import { amountInWords } from '#lib/domain/amount-words';

describe('amountInWords', () => {
	it.each([
		[0, 'zéro euro'],
		[100, 'un euro'],
		[2100, 'vingt et un euros'],
		[7100, 'soixante et onze euros'],
		[8000, 'quatre-vingts euros'],
		[8100, 'quatre-vingt-un euros'],
		[9500, 'quatre-vingt-quinze euros'],
		[20000, 'deux cents euros'],
		[20300, 'deux cent trois euros'],
		[100000, 'mille euros'],
		[200000, 'deux mille euros'],
		[8000000, 'quatre-vingt mille euros'],
		[123456, 'mille deux cent trente-quatre euros et cinquante-six centimes'],
		[100001, 'mille euros et un centime'],
		[200000000, 'deux millions d’euros'],
		[8000000000, 'quatre-vingts millions d’euros']
	])('%i cents', (cents, words) => {
		expect(amountInWords(cents)).toBe(words);
	});
});
