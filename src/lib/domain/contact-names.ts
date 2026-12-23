import { normalize } from './assistant';

const words = (name: string) =>
	normalize(name)
		.split(/[^a-z0-9]+/)
		.filter(Boolean)
		.sort()
		.join(' ');

/** « MARTIN Alice » and « Alice Martin » are one person: same words, whatever the order, case or accents */
export const similarNames = (a: string, b: string) => {
	const left = words(a);
	return left !== '' && left === words(b);
};

const digits = (value: string) => value.replace(/\D/g, '');

/** The same registration number, whatever the spaces or dots; an empty one never matches */
export const sameSiret = (a: string, b: string) => digits(a) !== '' && digits(a) === digits(b);

/** Contacts that look like the one being entered: same words in another order, or the same SIRET */
export const findSimilar = <Contact extends { name: string; siret?: string }>(
	name: string,
	contacts: Contact[],
	siret = ''
) =>
	contacts.filter(
		(contact) =>
			contact.name !== name &&
			(similarNames(contact.name, name) || sameSiret(contact.siret ?? '', siret))
	);
