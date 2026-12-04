export interface Suggestible {
	id: number;
	label: string;
	explanation: string;
	keywords: string;
	topic: string;
	isAsset: boolean;
}

export const topics = {
	equipment: 'Du matériel ou un objet',
	service: 'Un service ou une prestation',
	premises: 'Un local, un port, une assurance',
	travel: 'Un déplacement, un repas',
	people: 'Des salaires, des charges, de la formation',
	fees: 'Une cotisation, une licence, une taxe, des frais bancaires',
	resale: 'Des produits destinés à être revendus'
} as const;

export type Topic = keyof typeof topics;

export const normalize = (text: string) =>
	text
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toLowerCase();

const stopWords = new Set([
	'de',
	'du',
	'des',
	'la',
	'le',
	'les',
	'un',
	'une',
	'pour',
	'et',
	'en',
	'au',
	'frais',
	'autre',
	'autres'
]);

const startsAWord = (text: string, word: string) =>
	normalize(text)
		.split(/[^a-z0-9]+/)
		.some((part) => part.startsWith(word));

export function search<T extends Suggestible>(categories: T[], query: string): T[] {
	const words = normalize(query)
		.split(/[^a-z0-9]+/)
		.filter((word) => word.length > 1 && !stopWords.has(word));
	if (words.length === 0) return [];
	return categories
		.map((category) => {
			const score = words.reduce((sum, word) => {
				if (startsAWord(category.label, word)) return sum + 3;
				if (startsAWord(category.keywords, word)) return sum + 2;
				return startsAWord(category.explanation, word) ? sum + 1 : sum;
			}, 0);
			return { category, score };
		})
		.filter((result) => result.score > 0)
		.sort((a, b) => b.score - a.score)
		.map((result) => result.category);
}

export function guide<T extends Suggestible>(categories: T[], topic: Topic, durable: boolean): T[] {
	const isAsset = topic === 'equipment' && durable;
	return categories.filter((category) => category.topic === topic && category.isAsset === isAsset);
}
