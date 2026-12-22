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

export const findSimilar = <Contact extends { name: string }>(name: string, contacts: Contact[]) =>
	contacts.filter((contact) => contact.name !== name && similarNames(contact.name, name));
