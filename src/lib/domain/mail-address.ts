/** Rules on e-mail addresses, without any I/O: shape, typing mistakes, filler addresses */

export type AddressQuality = 'VALID' | 'UNPROVEN' | 'SUSPECT' | 'INVALID';

export const qualityLabels: Record<AddressQuality, string> = {
	VALID: 'Déjà reçue',
	UNPROVEN: 'Non éprouvée',
	SUSPECT: 'Douteuse',
	INVALID: 'Invalide'
};

export const normalizeEmail = (value: string) => value.trim().toLowerCase();

const local = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/;
const label = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;

/** Why the shape of an address is wrong; null when it is fine */
export function formatProblem(raw: string): string | null {
	const email = raw.trim();
	if (!email) return 'Adresse vide.';
	if (/\s/.test(email)) return 'L’adresse contient une espace.';
	if ((email.match(/@/g) ?? []).length !== 1) return 'Une adresse contient un seul « @ ».';
	const [name, domain] = email.toLowerCase().split('@') as [string, string];
	if (
		!name ||
		name.length > 64 ||
		!local.test(name) ||
		name.startsWith('.') ||
		name.endsWith('.')
	) {
		return 'La partie avant le « @ » n’est pas valide.';
	}
	if (name.includes('..')) return 'L’adresse contient deux points de suite.';
	const parts = domain.split('.');
	if (parts.length < 2 || parts.some((part) => !label.test(part))) {
		return 'Le domaine n’est pas valide.';
	}
	if (!/^[a-z]{2,}$/.test(parts.at(-1)!)) return 'Le suffixe du domaine n’est pas valide.';
	return null;
}

const typos: Record<string, string> = {
	'gmial.com': 'gmail.com',
	'gmai.com': 'gmail.com',
	'gmail.fr': 'gmail.com',
	'gmail.con': 'gmail.com',
	'gmaill.com': 'gmail.com',
	'gamil.com': 'gmail.com',
	'hotmial.fr': 'hotmail.fr',
	'hotmial.com': 'hotmail.com',
	'hotmal.fr': 'hotmail.fr',
	'hotmail.con': 'hotmail.com',
	'wanadoo.com': 'wanadoo.fr',
	'wanadoo.fe': 'wanadoo.fr',
	'orange.f': 'orange.fr',
	'orange.fe': 'orange.fr',
	'oranje.fr': 'orange.fr',
	'yahou.fr': 'yahoo.fr',
	'yaho.fr': 'yahoo.fr',
	'yahoo.fe': 'yahoo.fr',
	'outlok.com': 'outlook.com',
	'outlook.con': 'outlook.com',
	'laposte.fr.fr': 'laposte.net',
	'free.com': 'free.fr',
	'sfr.com': 'sfr.fr'
};

/** The providers people write wrong, the likeliest first */
const common = [
	'gmail.com',
	'hotmail.fr',
	'hotmail.com',
	'orange.fr',
	'yahoo.fr',
	'yahoo.com',
	'wanadoo.fr',
	'laposte.net',
	'outlook.fr',
	'outlook.com',
	'icloud.com'
];

/** Real providers whose name is close to one of the above: never a typing mistake */
const real = new Set([
	...common,
	...['mail.com', 'email.com', 'ymail.com', 'gmx.com', 'gmx.fr', 'gmx.net', 'gmx.de', 'mailo.com'],
	...['hotmail.be', 'hotmail.ch', 'hotmail.de', 'hotmail.es', 'hotmail.it', 'hotmail.co.uk'],
	...['outlook.be', 'outlook.de', 'outlook.es', 'outlook.it', 'outlook.pt'],
	...['yahoo.be', 'yahoo.de', 'yahoo.es', 'yahoo.it', 'yahoo.ca', 'yahoo.co.uk', 'yahoo.co.jp']
]);

/** Letters added, removed, replaced or swapped with their neighbour to go from one word to the other */
function distance(a: string, b: string) {
	const rows = [Array.from({ length: b.length + 1 }, (_, j) => j)];
	for (let i = 1; i <= a.length; i++) {
		const row = [i];
		for (let j = 1; j <= b.length; j++) {
			const same = a[i - 1] === b[j - 1] ? 0 : 1;
			let best = Math.min(rows[i - 1]![j]! + 1, row[j - 1]! + 1, rows[i - 1]![j - 1]! + same);
			if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
				best = Math.min(best, rows[i - 2]![j - 2]! + 1);
			row.push(best);
		}
		rows.push(row);
	}
	return rows[a.length]![b.length]!;
}

/** The common provider a domain is one or two typing mistakes away from */
function closeProvider(domain: string) {
	if (real.has(domain) || throwaway.has(domain)) return undefined;
	// So many services end in « mail » that two letters apart is another service, not a mistake
	const limit = /mail\.[^.]+$/.test(domain) ? 1 : 2;
	const ranked = common
		.map((provider) => ({ provider, gap: distance(domain, provider) }))
		.filter(({ gap }) => gap > 0 && gap <= limit)
		.sort((a, b) => a.gap - b.gap);
	return ranked[0]?.provider;
}

/** The address as it was probably meant, for a domain written wrong; undefined when nothing looks wrong */
export function typoSuggestion(email: string) {
	const [name, domain] = normalizeEmail(email).split('@');
	const fixed = domain ? (typos[domain] ?? closeProvider(domain)) : undefined;
	return fixed ? `${name}@${fixed}` : undefined;
}

/** The address probably meant: a domain written right, no accent before the « @ »; undefined without a better guess */
export function correctionSuggestion(email: string) {
	const plain = normalizeEmail(email)
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.replace(/\s+/g, '');
	const guess = typoSuggestion(plain) ?? plain;
	return guess !== normalizeEmail(email) && !formatProblem(guess) ? guess : undefined;
}

/**
 * The address as the name of the person would write it, when a single letter sets them apart
 * (« milo.verdgon » for Verdugon). Only a hint: the name may be the one that is wrong.
 */
export function nameSuggestion(email: string, firstName: string, lastName: string) {
	const [name, domain] = normalizeEmail(email).split('@');
	const first = lettersOf(firstName);
	const last = lettersOf(lastName);
	if (!name || !domain || first.length < 2 || last.length < 4) return undefined;
	// Runs of letters with what separates them, so that the address keeps its own shape
	const parts = name.split(/([^a-z]+)/);
	const words = parts.filter((part) => /^[a-z]{2,}$/.test(part));
	// « famille.farigol » is not a mistake for « camille.farigol »
	if (words.some((word) => word.startsWith('famil'))) return undefined;
	const said = words.join('');
	const written = [first + last, last + first, first[0] + last, last + first[0]];
	if (
		written.some((form) => said.includes(form)) ||
		(words.includes(first) && words.includes(last))
	)
		return undefined;
	const close = (word: string, wanted: string) =>
		wanted.length >= 5 && word !== first && word !== last && distance(word, wanted) === 1;
	const rebuilt = (from: string, to: string) =>
		`${parts.map((part) => (part === from ? to : part)).join('')}@${domain}`;
	for (const word of words) {
		// The other half of the name must be there: a word alone may be anyone's
		if (words.includes(first) && close(word, last)) return rebuilt(word, last);
		if (words.includes(last) && close(word, first)) return rebuilt(word, first);
		for (const form of [first + last, last + first])
			if (form.length >= 9 && close(word, form)) return rebuilt(word, form);
		for (const form of [first[0] + last, last + first[0]])
			// « v.farigol » or « vfarigol » is someone else of the family, not a mistake for « cfarigol »
			if (last.length >= 6 && !word.includes(last) && close(word, form)) return rebuilt(word, form);
	}
	return undefined;
}

const lettersOf = (text: string) =>
	text
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toLowerCase()
		.replace(/[^a-z]/g, '');

const throwaway = new Set([
	'yopmail.com',
	'yopmail.fr',
	'mailinator.com',
	'guerrillamail.com',
	'10minutemail.com',
	'tempmail.com',
	'trashmail.com',
	'jetable.org',
	'sharklasers.com'
]);

/** The words (before the @) that stand in for an address nobody gave: "test, xxx…" as a list */
export const parseFillerWords = (value: string) =>
	value
		.split(/[,\n;]/)
		.map((word) => word.trim().toLowerCase())
		.filter(Boolean);

/** Typed to get past a compulsory field, whatever words the association adds */
const usualFillers = new Set([
	...[
		'azerty',
		'qwerty',
		'qwertz',
		'azertyuiop',
		'asdf',
		'qsdf',
		'abcd',
		'abcdef',
		'bidon',
		'fake'
	],
	...['noreply', 'nomail', 'aucun', 'aucune', 'sansadresse', 'pasdadresse', 'nepasrepondre']
]);

/** Why an address looks like a filler, or null */
export function fillerProblem(email: string, words: string[]) {
	const [name = '', domain = ''] = normalizeEmail(email).split('@');
	if (throwaway.has(domain)) return 'Adresse jetable.';
	const bare = name.replace(/[._-]/g, '');
	if (words.some((word) => bare === word || /^(.)\1{2,}$/.test(bare))) {
		return 'Adresse de remplissage (« ' + name + ' »).';
	}
	const word = bare.replace(/\d+$/, '');
	// « blabla », « toto »; « test123 » as well as « test »
	if (
		/^([a-z]{2,3})\1+$/.test(bare) ||
		usualFillers.has(word) ||
		(word.length >= 4 && words.includes(word))
	) {
		return 'Adresse sans doute inventée (« ' + name + ' »).';
	}
	if (/^[b-df-hj-np-tv-xz]{6,}$/.test(name)) {
		return 'Suite de lettres improbable (« ' + name + ' »).';
	}
	if (
		/^(.)\1?@(.)\2?\.\w+$/.test(email.toLowerCase()) ||
		/^[a-z]@[a-z]\.[a-z]+$/.test(email.toLowerCase())
	) {
		return 'Adresse trop courte pour être vraie.';
	}
	return null;
}

/**
 * Whether an address stands for people who do not belong together. A blended family or a parent who
 * books for friends of the children gathers three or four surnames; more is an address given for want of one.
 */
export const sharedByStrangers = (surnames: string[], limit = 5) =>
	new Set(
		surnames
			.map((name) =>
				name
					.normalize('NFD')
					.replace(/\p{Diacritic}/gu, '')
					.toLowerCase()
					.replace(/[^a-z]/g, '')
			)
			.filter(Boolean)
	).size >= limit;

export const sharedReason = 'Adresse partagée par des personnes de familles différentes.';

export interface Assessment {
	quality: AddressQuality;
	reason: string;
}

/** What the free checks say of an address; the real result of a sending comes later and wins over it */
export function assess(
	email: string,
	options: { fillerWords: string[]; surnames?: string[]; delivered?: boolean }
): Assessment {
	const shape = formatProblem(email);
	if (shape) return { quality: 'INVALID', reason: shape };
	const suggestion = typoSuggestion(email);
	if (suggestion)
		return { quality: 'SUSPECT', reason: `Faute de frappe probable : ${suggestion} ?` };
	const filler = fillerProblem(email, options.fillerWords);
	if (filler) return { quality: 'SUSPECT', reason: filler };
	if (options.surnames && sharedByStrangers(options.surnames)) {
		return {
			quality: 'SUSPECT',
			reason: sharedReason
		};
	}
	return { quality: options.delivered ? 'VALID' : 'UNPROVEN', reason: '' };
}

/** The greeting: the first names only when every person is an adult and the names differ */
export function greeting(people: { firstName: string; adult: boolean | undefined }[]) {
	const names = people.map((person) => person.firstName.trim());
	const usable =
		people.length > 0 &&
		people.length <= 4 &&
		people.every((person) => person.adult === true) &&
		names.every(Boolean) &&
		new Set(names.map((name) => name.toLowerCase())).size === names.length;
	if (!usable) return 'Bonjour,';
	const list =
		names.length === 1 ? names[0]! : `${names.slice(0, -1).join(', ')} et ${names.at(-1)}`;
	return `Bonjour ${list},`;
}

/** The address shown to a stranger on the unsubscription page: j***@exemple.org */
export function maskEmail(email: string) {
	const [name = '', domain = ''] = email.split('@');
	return `${name.slice(0, 1)}***@${domain}`;
}

/** The list of addresses with the filter one came from; an unknown filter is left out */
export const listPath = (filter: unknown) =>
	`/communication/adresses${typeof filter === 'string' && /^[a-z]+$/.test(filter) && filter !== 'all' ? `?filtre=${filter}` : ''}`;

export interface TypedAddress {
	email: string;
	name: string;
}

/** Addresses typed or pasted from a mail program: « Name <address> » or a bare address, one per line or separated by commas */
export function parseAddresses(text: string) {
	const found = new Map<string, TypedAddress>();
	const invalid: string[] = [];
	for (const part of text.split(/[\n;,]+/)) {
		const entry = part.trim();
		if (!entry) continue;
		const named = /^(.*?)\s*<([^<>]+)>$/.exec(entry);
		const email = normalizeEmail(named ? named[2]! : entry);
		if (formatProblem(email)) {
			invalid.push(entry);
			continue;
		}
		const name = (named?.[1] ?? '').replace(/^["'«\s]+|["'»\s]+$/g, '');
		if (!found.get(email)?.name) found.set(email, { email, name });
	}
	return { addresses: [...found.values()], invalid };
}
