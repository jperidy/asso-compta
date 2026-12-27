import { normalize } from './assistant';

/** The same for every way of writing a name: order, case and accents do not count */
export const nameKey = (name: string) =>
	normalize(name)
		.split(/[^a-z0-9]+/)
		.filter(Boolean)
		.sort()
		.join(' ');

/** « MARTIN Alice » and « Alice Martin » are one person: same words, whatever the order, case or accents */
export const similarNames = (a: string, b: string) => {
	const left = nameKey(a);
	return left !== '' && left === nameKey(b);
};

const digits = (value: string) => value.replace(/\D/g, '');

/** The same registration number, whatever the spaces or dots; an empty one never matches */
export const sameSiret = (a: string, b: string) => digits(a) !== '' && digits(a) === digits(b);
