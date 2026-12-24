import { describe, expect, it } from 'vitest';
import {
	assess,
	formatProblem,
	greeting,
	maskEmail,
	parseFillerWords,
	sharedByStrangers,
	typoSuggestion
} from '#lib/domain/mail-address';

const words = parseFillerWords('test, xxx, pasdemail');

describe('address shape', () => {
	it('accepts usual addresses', () => {
		for (const ok of ['a.b@exemple.fr', 'prenom+club@sous.exemple.org', "o'neil@exemple.com"]) {
			expect(formatProblem(ok)).toBeNull();
		}
	});
	it('names what is wrong', () => {
		expect(formatProblem('')).toMatch(/vide/);
		expect(formatProblem('a b@exemple.fr')).toMatch(/espace/);
		expect(formatProblem('a@@exemple.fr')).toMatch(/seul/);
		expect(formatProblem('a@exemple')).toMatch(/domaine/);
		expect(formatProblem('a@exemple.f')).toMatch(/suffixe/);
		expect(formatProblem('a..b@exemple.fr')).toMatch(/points/);
		expect(formatProblem('.a@exemple.fr')).toMatch(/avant/);
		expect(formatProblem('a@exemple.fr.')).toMatch(/domaine/);
	});
});

describe('suspect addresses', () => {
	it('suggests the right domain', () => {
		expect(typoSuggestion('Zoe@Gmial.com')).toBe('zoe@gmail.com');
		expect(typoSuggestion('zoe@gmail.com')).toBeUndefined();
	});
	it('flags filler and throwaway addresses', () => {
		expect(assess('test@exemple.fr', { fillerWords: words }).quality).toBe('SUSPECT');
		expect(assess('x.x.x@exemple.fr', { fillerWords: words }).quality).toBe('SUSPECT');
		expect(assess('a@a.fr', { fillerWords: words }).quality).toBe('SUSPECT');
		expect(assess('nom@yopmail.com', { fillerWords: words }).reason).toMatch(/jetable/);
	});
	it('flags an address shared by three different surnames, not by a family', () => {
		expect(sharedByStrangers(['Martin', 'martin', 'Martin'])).toBe(false);
		expect(sharedByStrangers(['Martin', 'Durand', 'Léon'])).toBe(true);
		expect(assess('x@exemple.fr', { fillerWords: [], surnames: ['A', 'B', 'C'] }).quality).toBe(
			'SUSPECT'
		);
	});
	it('rates a clean address unproven until a delivery worked', () => {
		expect(assess('alice@exemple.fr', { fillerWords: words }).quality).toBe('UNPROVEN');
		expect(assess('alice@exemple.fr', { fillerWords: words, delivered: true }).quality).toBe(
			'VALID'
		);
		expect(assess('alice@exemple', { fillerWords: words }).quality).toBe('INVALID');
	});
});

describe('greeting', () => {
	const adult = (firstName: string) => ({ firstName, adult: true });
	it('uses the first names of adults with different names', () => {
		expect(greeting([adult('Camille'), adult('Alex')])).toBe('Bonjour Camille et Alex,');
		expect(greeting([adult('Camille')])).toBe('Bonjour Camille,');
		expect(greeting([adult('A'), adult('B'), adult('C')])).toBe('Bonjour A, B et C,');
	});
	it('stays neutral otherwise', () => {
		expect(greeting([adult('Camille'), adult('camille')])).toBe('Bonjour,');
		expect(greeting([adult('Camille'), { firstName: 'Noa', adult: false }])).toBe('Bonjour,');
		expect(greeting([adult('Camille'), { firstName: 'Noa', adult: undefined }])).toBe('Bonjour,');
		expect(greeting([adult('')])).toBe('Bonjour,');
		expect(greeting([])).toBe('Bonjour,');
	});
});

describe('unsubscription page', () => {
	it('masks the address', () => {
		expect(maskEmail('jean@exemple.org')).toBe('j***@exemple.org');
	});
});
