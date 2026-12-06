import { normalize } from './assistant';

/** Every word typed must appear somewhere in the fields, ignoring case and accents */
export function matchesText(query: string, ...fields: (string | null | undefined)[]) {
	const words = normalize(query).split(/\s+/).filter(Boolean);
	const haystack = normalize(fields.filter(Boolean).join(' '));
	return words.every((word) => haystack.includes(word));
}
