/** Words banks print for a deposit of notes and coins or a withdrawal: the starting list */
export const defaultCashWords =
	'VERST, VERSEMENT, DEPOT, DEP, ESPECES, ESPECE, ESP, REMISE ESP, RETRAIT, DAB, AUTOMATE, GAB';

const plain = (text: string) =>
	text
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toUpperCase();

/** Words are separated by commas or line breaks; case and accents do not matter */
export function parseCashWords(text: string) {
	return [
		...new Set(
			text
				.split(/[,;\n]/)
				.map((word) => plain(word).replace(/\s+/g, ' ').trim())
				.filter(Boolean)
		)
	];
}

/** A word counts only as a whole word of the label: "VERS" is not "VERST" */
export function looksLikeCash(label: string, words: string[]) {
	const text = ` ${plain(label).replace(/[^A-Z0-9]+/g, ' ')} `;
	return words.some((word) => {
		const wanted = word.replace(/[^A-Z0-9]+/g, ' ').trim();
		return wanted !== '' && text.includes(` ${wanted} `);
	});
}
