import { describe, expect, it } from 'vitest';
import {
	correctionSuggestion,
	listPath,
	nameSuggestion,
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
	it('finds the common provider behind an unlikely domain, and leaves the real ones alone', () => {
		for (const [wrong, right] of [
			['gmzil.com', 'gmail.com'],
			['wandoo.fr', 'wanadoo.fr'],
			['ytayoo.fr', 'yahoo.fr'],
			['outlouc.fr', 'outlook.fr'],
			['hotlook.com', 'outlook.com'],
			['hotmali.com', 'hotmail.com']
		])
			expect(typoSuggestion(`zoe@${wrong}`), wrong).toBe(`zoe@${right}`);
		for (const fine of [
			'mailo.com',
			'me.com',
			'msn.com',
			'free.fr',
			'sfr.fr',
			'gmx.de',
			'live.be',
			'yopmail.com',
			'fotomail.com'
		])
			expect(typoSuggestion(`zoe@${fine}`), fine).toBeUndefined();
	});
	it('compares an address with the name, one letter apart', () => {
		for (const [email, first, last, right] of [
			['milo.verdgon@free.fr', 'MILÔ', 'VERDUGÖN', 'milo.verdugon@free.fr'],
			['brzalec.capucine@free.fr', 'Capucine', 'Brizalec', 'brizalec.capucine@free.fr'],
			['ulysse.dorvl8@free.fr', 'Ulysse', 'Dorvél', 'ulysse.dorvel8@free.fr'],
			['oplumevanc@free.fr', 'Ondine', 'Plumevance', 'oplumevance@free.fr'],
			['anamrtin@free.fr', 'Ana', 'Martin', 'anamartin@free.fr'],
			['capucnefarigol29@free.fr', 'Capucine', 'Farigol', 'capucinefarigol29@free.fr']
		] as const)
			expect(nameSuggestion(email, first, last), email).toBe(right);
	});
	it('leaves alone an address that says the name, or something else', () => {
		for (const [email, first, last] of [
			['ulysse.b.dorvel@free.fr', 'Ulysse', 'Dorvel'],
			['famille.farigol@free.fr', 'Camille', 'Farigol'],
			['jean.le-gall@free.fr', 'Jean', 'Le Gall'],
			['lemarin29@free.fr', 'Ana', 'Martin'],
			['verdgon@free.fr', 'Milo', 'Verdugon'],
			['vfarigol@free.fr', 'Capucine', 'Farigol'],
			['farigol.v@free.fr', 'Capucine', 'Farigol'],
			['ana@free.fr', '', '']
		] as const)
			expect(nameSuggestion(email, first, last), email).toBeUndefined();
	});
	it('goes back to the list it came from', () => {
		expect(listPath('name')).toBe('/communication/adresses?filtre=name');
		for (const other of ['all', null, '//evil', 'a&b'])
			expect(listPath(other)).toBe('/communication/adresses');
	});
	it('flags invented addresses, not short or unusual names', () => {
		const quality = (name: string) => assess(`${name}@gmail.com`, { fillerWords: words }).quality;
		for (const name of ['blabla', 'toto', 'azerty', 'azerty12', 'test123', 'wkgttr', 'no.reply'])
			expect(quality(name), name).toBe('SUSPECT');
		for (const name of ['lise.verdugon20', 'bldm1971', 'jljlfarigol', 'capucapu29', 'jl', 'm3o3'])
			expect(quality(name), name).toBe('UNPROVEN');
	});
	it('proposes a correction only when it has a better one', () => {
		expect(correctionSuggestion('zoé.françois@gmail.com')).toBe('zoe.francois@gmail.com');
		expect(correctionSuggestion('zoé@gamil.com')).toBe('zoe@gmail.com');
		expect(correctionSuggestion('zoe @gmail.com')).toBe('zoe@gmail.com');
		expect(correctionSuggestion('zoe@gmail.com')).toBeUndefined();
		expect(correctionSuggestion('é@@x')).toBeUndefined();
	});
	it('flags filler and throwaway addresses', () => {
		expect(assess('test@exemple.fr', { fillerWords: words }).quality).toBe('SUSPECT');
		expect(assess('x.x.x@exemple.fr', { fillerWords: words }).quality).toBe('SUSPECT');
		expect(assess('a@a.fr', { fillerWords: words }).quality).toBe('SUSPECT');
		expect(assess('nom@yopmail.com', { fillerWords: words }).reason).toMatch(/jetable/);
	});
	it('flags an address shared by many surnames, not by a family and its friends', () => {
		expect(sharedByStrangers(['Martin', 'martin', 'Martin'])).toBe(false);
		expect(sharedByStrangers(['Martin', 'Durand', 'Léon', 'Petit'])).toBe(false);
		expect(sharedByStrangers(['A', 'B', 'C', 'D', 'E'])).toBe(true);
		expect(
			assess('x@exemple.fr', { fillerWords: [], surnames: ['A', 'B', 'C', 'D', 'E'] }).quality
		).toBe('SUSPECT');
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
