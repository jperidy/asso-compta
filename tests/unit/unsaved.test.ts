import { describe, expect, it } from 'vitest';
import { signature } from '#lib/components/unsaved';

const sign = (entries: [string, string | File][]) => {
	const data = new FormData();
	for (const [name, value] of entries) data.append(name, value);
	return signature(data);
};

describe('signature', () => {
	it('is the same for the same content', () => {
		expect(sign([['name', 'Alex']])).toBe(sign([['name', 'Alex']]));
	});

	it('changes when a value is typed, then returns when it is typed back', () => {
		const start = sign([['name', 'Alex']]);
		expect(sign([['name', 'Alexa']])).not.toBe(start);
		expect(sign([['name', 'Alex']])).toBe(start);
	});

	it('tells a chosen file from none', () => {
		const file = new File(['abc'], 'facture.pdf');
		expect(sign([['file', file]])).not.toBe(sign([['file', new File([], '')]]));
		expect(sign([['file', file]])).toContain('facture.pdf:3');
	});

	it('tells a checked box from an unchecked one', () => {
		expect(sign([['ok', 'on']])).not.toBe(sign([]));
	});
});
