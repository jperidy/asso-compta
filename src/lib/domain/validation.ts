interface Format {
	inputmode: 'numeric' | 'decimal' | 'tel' | 'text';
	// Characters removed as they are typed
	forbidden: RegExp;
	// Written for the HTML pattern attribute, and reused by the server
	pattern: string;
	message: string;
}

export const formats = {
	integer: {
		inputmode: 'numeric',
		forbidden: /[^0-9]/g,
		pattern: '[0-9]+',
		message: 'Indiquez un nombre entier.'
	},
	decimal: {
		inputmode: 'decimal',
		forbidden: /[^0-9., ]/g,
		pattern: '[0-9 ]+([.,][0-9]{1,2})?',
		message: 'Indiquez un nombre positif, par exemple 12,50.'
	},
	signed: {
		inputmode: 'text',
		forbidden: /[^0-9., -]/g,
		pattern: '-?[0-9 ]+([.,][0-9]{1,2})?',
		message: 'Indiquez un montant, par exemple 12,50.'
	},
	phone: {
		inputmode: 'tel',
		forbidden: /[^0-9+ .()-]/g,
		pattern: '\\+?[0-9 .\\(\\)\\-]{6,20}',
		message: 'Numéro de téléphone invalide.'
	},
	zip: {
		inputmode: 'numeric',
		forbidden: /[^0-9]/g,
		pattern: '[0-9]{5}',
		message: 'Le code postal compte 5 chiffres.'
	},
	foreignZip: {
		inputmode: 'text',
		forbidden: /[^A-Za-z0-9 -]/g,
		pattern: '[A-Za-z0-9 \\-]{3,10}',
		message: 'Code postal invalide.'
	},
	siret: {
		inputmode: 'numeric',
		forbidden: /[^0-9 ]/g,
		pattern: '([0-9] ?){14}',
		message: 'Le SIRET compte 14 chiffres.'
	},
	ape: {
		inputmode: 'text',
		forbidden: /[^A-Za-z0-9.]/g,
		pattern: '[0-9]{2}\\.?[0-9]{2}[A-Za-z]',
		message: 'Code APE : 4 chiffres et une lettre.'
	},
	iban: {
		inputmode: 'text',
		forbidden: /[^A-Za-z0-9 ]/g,
		pattern: '[A-Za-z]{2}[0-9]{2}[A-Za-z0-9 ]{10,36}',
		message: 'IBAN invalide.'
	},
	account: {
		inputmode: 'numeric',
		forbidden: /[^0-9]/g,
		pattern: '[1-8][0-9]{2,9}',
		message: 'Un numéro de compte compte 3 à 10 chiffres.'
	}
} as const satisfies Record<string, Format>;

export type FormatName = keyof typeof formats;

export const matches = (name: FormatName, value: string) =>
	new RegExp(`^(?:${formats[name].pattern})$`, 'v').test(value);

// ISO 13616 check digits: the rearranged number must leave a remainder of 1 modulo 97
export function isIban(value: string) {
	const iban = value.replace(/\s/g, '').toUpperCase();
	if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban)) return false;
	let remainder = 0;
	for (const character of iban.slice(4) + iban.slice(0, 4)) {
		const digits = String(parseInt(character, 36));
		remainder = Number(`${remainder}${digits}`) % 97;
	}
	return remainder === 1;
}

export const restrict = (name: FormatName | undefined) => (node: HTMLInputElement) => {
	if (!name) return;
	const clean = () => {
		const cleaned = node.value.replace(formats[name].forbidden, '');
		if (cleaned !== node.value) node.value = cleaned;
	};
	// Capture runs first, so the bound value never sees the refused characters
	node.addEventListener('input', clean, true);
	return () => node.removeEventListener('input', clean, true);
};
