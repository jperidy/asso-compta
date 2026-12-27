import { describe, expect, it } from 'vitest';
import { localPath, originLabel, withChoice, withOrigin } from '#lib/domain/navigation';
import { placeholderFor } from '#lib/domain/placeholders';

describe('back to the public of a message', () => {
	it('ticks what was just created, and leaves any other page alone', () => {
		expect(withChoice('/communication/3/public?liste=1', 'liste', 7)).toBe(
			'/communication/3/public?liste=1&liste=7'
		);
		expect(withChoice('/communication/3/public?', 'audience', 2)).toContain('audience=2');
		expect(withChoice('/communication/audiences', 'audience', 2)).toBe('/communication/audiences');
		expect(withChoice(null, 'liste', 7)).toBeNull();
	});
});

describe('origin of a task', () => {
	it('only accepts paths of this application', () => {
		expect(localPath('/')).toBe('/');
		expect(localPath('/ventes?type=devis&statut=ISSUED')).toBe('/ventes?type=devis&statut=ISSUED');
		for (const value of [
			'//evil.example',
			'/\\evil.example',
			'https://evil.example',
			'javascript:alert(1)',
			'ventes',
			'/ a',
			'',
			null,
			42
		]) {
			expect(localPath(value), String(value)).toBeNull();
		}
	});

	it('adds the origin to a link, whatever its query', () => {
		expect(withOrigin('/ventes/3', '/')).toBe('/ventes/3?origine=%2F');
		expect(withOrigin('/ventes/3?x=1', '/depenses?a-payer=on')).toBe(
			'/ventes/3?x=1&origine=%2Fdepenses%3Fa-payer%3Don'
		);
		expect(withOrigin('/ventes/3', null)).toBe('/ventes/3');
	});

	it('names where the way back leads', () => {
		expect(originLabel('/')).toBe('Accueil');
		expect(originLabel('/depenses?a-payer=on')).toBe('Dépenses');
		expect(originLabel('/ventes?type=devis')).toBe('Liste');
		expect(originLabel('/depenses/12')).toBe('Dépense');
		expect(originLabel('/inventaire/affectations/4')).toBe('Coût rattaché');
		expect(originLabel('/inventaire/affectations')).toBe('Coûts rattachés');
		expect(originLabel('/inventaire/7')).toBe('Fiche');
	});
});

describe('examples in empty fields', () => {
	it('gives one to what has a typical value, and none to passwords and dates', () => {
		expect(placeholderFor('email')).toContain('@');
		expect(placeholderFor('amount', 'decimal')).toBe('0,00');
		expect(placeholderFor('password', undefined, 'password')).toBeUndefined();
		expect(placeholderFor('date', undefined, 'date')).toBeUndefined();
		expect(placeholderFor('unknownName')).toBeUndefined();
	});
});
