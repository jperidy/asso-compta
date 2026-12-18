import { describe, expect, it } from 'vitest';
import { qrPath } from '#lib/domain/qr';
import { requiredAccess, limitedAllows } from '#lib/server/access';
import { allowed } from '#lib/server/throttle';

describe('qr code', () => {
	it('draws a square code that grows with the text', () => {
		const short = qrPath('https://example.org/m/AbCdEf12');
		const long = qrPath(`https://example.org/${'a'.repeat(120)}`);
		expect(short.path.startsWith('M')).toBe(true);
		expect(short.size).toBeGreaterThanOrEqual(21);
		expect(long.size).toBeGreaterThan(short.size);
	});
});

describe('page behind the qr code', () => {
	it('is open to everyone, for an eight-character code only', () => {
		expect(requiredAccess('/m/AbCdEf12', 'GET')).toBe('public');
		expect(requiredAccess('/m/AbCdEf12', 'POST')).toBe('public');
		expect(requiredAccess('/m/court', 'GET')).not.toBe('public');
		expect(requiredAccess('/m/AbCdEf12/autre', 'GET')).not.toBe('public');
	});

	it('lets staff with limited access close a report, not print labels', () => {
		expect(limitedAllows('/inventaire/signalements', 'POST')).toBe(true);
		expect(requiredAccess('/inventaire/etiquettes', 'GET')).toBe('write');
	});
});

describe('throttle', () => {
	it('refuses after the maximum within the window and forgives afterwards', () => {
		expect(allowed('k', 2, 1000, 0)).toBe(true);
		expect(allowed('k', 2, 1000, 10)).toBe(true);
		expect(allowed('k', 2, 1000, 20)).toBe(false);
		expect(allowed('other', 2, 1000, 20)).toBe(true);
		expect(allowed('k', 2, 1000, 2000)).toBe(true);
	});
});
