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

/** The address as it was probably meant, for a domain written wrong; undefined when nothing looks wrong */
export function typoSuggestion(email: string) {
	const [name, domain] = normalizeEmail(email).split('@');
	const fixed = domain ? typos[domain] : undefined;
	return fixed ? `${name}@${fixed}` : undefined;
}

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

/** Why an address looks like a filler, or null */
export function fillerProblem(email: string, words: string[]) {
	const [name = '', domain = ''] = normalizeEmail(email).split('@');
	if (throwaway.has(domain)) return 'Adresse jetable.';
	const bare = name.replace(/[._-]/g, '');
	if (words.some((word) => bare === word || /^(.)\1{2,}$/.test(bare))) {
		return 'Adresse de remplissage (« ' + name + ' »).';
	}
	if (
		/^(.)\1?@(.)\2?\.\w+$/.test(email.toLowerCase()) ||
		/^[a-z]@[a-z]\.[a-z]+$/.test(email.toLowerCase())
	) {
		return 'Adresse trop courte pour être vraie.';
	}
	return null;
}

/** Surnames an address stands for: three different ones is not a family */
export const sharedByStrangers = (surnames: string[], limit = 3) =>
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
			reason: 'Adresse partagée par des personnes de familles différentes.'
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
