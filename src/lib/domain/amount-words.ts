const units = [
	'zéro',
	'un',
	'deux',
	'trois',
	'quatre',
	'cinq',
	'six',
	'sept',
	'huit',
	'neuf',
	'dix',
	'onze',
	'douze',
	'treize',
	'quatorze',
	'quinze',
	'seize',
	'dix-sept',
	'dix-huit',
	'dix-neuf'
];
const tens = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante'];

function belowHundred(value: number): string {
	if (value < 20) return units[value]!;
	const ten = Math.floor(value / 10);
	const unit = value % 10;
	if (ten === 7 || ten === 9) {
		const base = ten === 7 ? 'soixante' : 'quatre-vingt';
		if (ten === 7 && unit === 1) return 'soixante et onze';
		return `${base}-${units[10 + unit]}`;
	}
	if (ten === 8) return unit ? `quatre-vingt-${units[unit]}` : 'quatre-vingts';
	if (!unit) return tens[ten]!;
	return unit === 1 ? `${tens[ten]} et un` : `${tens[ten]}-${units[unit]}`;
}

function belowThousand(value: number, final: boolean): string {
	const hundreds = Math.floor(value / 100);
	const rest = value % 100;
	if (!hundreds) return belowHundred(rest);
	const head = hundreds === 1 ? 'cent' : `${units[hundreds]} cent${rest || !final ? '' : 's'}`;
	return rest ? `${head} ${belowHundred(rest)}` : head;
}

function integerInWords(value: number): string {
	if (value === 0) return 'zéro';
	const millions = Math.floor(value / 1_000_000);
	const thousands = Math.floor((value % 1_000_000) / 1000);
	const rest = value % 1000;
	const parts: string[] = [];
	if (millions) parts.push(`${belowThousand(millions, false)} million${millions > 1 ? 's' : ''}`);
	if (thousands) parts.push(thousands === 1 ? 'mille' : `${belowThousand(thousands, false)} mille`);
	if (rest) parts.push(belowThousand(rest, true));
	return parts.join(' ').replace(/quatre-vingts (mille|million)/g, 'quatre-vingt $1');
}

/** An amount in euros written out, as the tax receipt asks for it */
export function amountInWords(cents: number) {
	const euros = Math.floor(cents / 100);
	const remainder = cents % 100;
	const particle = euros >= 1_000_000 && euros % 1_000_000 === 0 ? 'd’' : '';
	const euroText = `${integerInWords(euros)} ${particle}euro${euros > 1 ? 's' : ''}`;
	return remainder
		? `${euroText} et ${integerInWords(remainder)} centime${remainder > 1 ? 's' : ''}`
		: euroText;
}
