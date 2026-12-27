import { describe, expect, it } from 'vitest';
import { canFollow, limitedAllows, requiredAccess } from '#lib/server/access';

describe('limited access', () => {
	it('lets the till and the counting through, not the products or the justification of a gap', () => {
		expect(limitedAllows('/comptoir', 'POST')).toBe(true);
		expect(limitedAllows('/comptoir/journee', 'POST')).toBe(true);
		expect(limitedAllows('/caisse/comptage', 'POST')).toBe(true);
		expect(limitedAllows('/comptoir/produits/nouveau', 'POST')).toBe(false);
		expect(limitedAllows('/comptoir/produits/3', 'POST')).toBe(false);
		expect(limitedAllows('/caisse/comptage/3', 'POST', '?/explain')).toBe(false);
		expect(limitedAllows('/caisse/controles', 'POST')).toBe(false);
	});

	it('lets a draft be proposed but not an expense be recorded', () => {
		expect(limitedAllows('/depenses/nouvelle', 'GET')).toBe(true);
		expect(limitedAllows('/depenses/nouvelle', 'POST', '?/draft')).toBe(true);
		expect(limitedAllows('/depenses/nouvelle', 'POST', '?/discard')).toBe(true);
		expect(limitedAllows('/depenses/nouvelle', 'POST')).toBe(false);
		expect(limitedAllows('/depenses/nouvelle', 'POST', '?/default')).toBe(false);
		expect(limitedAllows('/depenses/brouillons', 'POST', '?/submit')).toBe(true);
		expect(limitedAllows('/depenses/3/modifier', 'POST')).toBe(false);
	});

	it('lets records be completed and a task be marked done, nothing else of the equipment', () => {
		expect(limitedAllows('/inventaire/completer', 'POST')).toBe(true);
		expect(limitedAllows('/inventaire/4/journal/9/faite', 'POST')).toBe(true);
		expect(limitedAllows('/inventaire/nouveau', 'POST')).toBe(false);
		expect(limitedAllows('/inventaire/4/modifier', 'POST')).toBe(false);
		expect(limitedAllows('/inventaire/valeurs/3', 'POST')).toBe(false);
	});

	it('lets contacts and membership fees be added and corrected only', () => {
		expect(limitedAllows('/repertoire/nouveau', 'POST')).toBe(true);
		expect(limitedAllows('/contacts/3/modifier', 'POST')).toBe(true);
		expect(limitedAllows('/adherents/3/separer', 'POST', '?/separate')).toBe(false);
		expect(limitedAllows('/repertoire/doublons', 'POST', '?/all')).toBe(false);
		expect(limitedAllows('/operations/cotisations/nouvelle', 'POST')).toBe(true);
		expect(limitedAllows('/operations/recus/3/generer', 'POST')).toBe(false);
	});

	it('offers a link of the manual that adds only to those who may', () => {
		const accueil = { access: 'caisse:limited,adhesions:limited,partenaires:limited' };
		expect(canFollow(accueil, [], { href: '/comptoir', write: true })).toBe(true);
		expect(canFollow(accueil, [], { href: '/comptoir/produits/nouveau', write: true })).toBe(false);
		expect(canFollow(accueil, [], { href: '/repertoire/nouveau', write: true })).toBe(true);
		expect(requiredAccess('/inventaire/completer', 'POST')).toBe('write');
	});
});
