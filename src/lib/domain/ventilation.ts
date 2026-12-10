import { formatEuros } from './money';

export interface SplitLine {
	label: string;
	amountCents: number;
	categoryId: number;
	axisValueId: number | null;
	serviceStart: string;
	serviceEnd: string;
}

export const sumOf = (lines: Pick<SplitLine, 'amountCents'>[]) =>
	lines.reduce((sum, line) => sum + line.amountCents, 0);

/** What still has to be shared out; negative when the lines exceed the total */
export const remainderCents = (totalCents: number, lines: Pick<SplitLine, 'amountCents'>[]) =>
	totalCents - sumOf(lines);

/** The category that carries most of the document: the one lists and reports show by default */
export function mainCategoryId(lines: Pick<SplitLine, 'amountCents' | 'categoryId'>[]) {
	return lines.reduce((best, line) =>
		Math.abs(line.amountCents) > Math.abs(best.amountCents) ? line : best
	).categoryId;
}

/** The first thing wrong with a split, in words for the user; null when it holds together */
export function splitProblem(totalCents: number, lines: SplitLine[]) {
	if (lines.length === 0) return 'Ajoutez au moins une ligne.';
	if (lines.some((line) => line.amountCents === 0))
		return 'Une ligne ne peut pas avoir un montant nul.';
	if (lines.some((line) => Math.sign(line.amountCents) !== Math.sign(totalCents))) {
		return 'Toutes les lignes doivent avoir le même sens que le total.';
	}
	const gap = remainderCents(totalCents, lines);
	if (gap !== 0) {
		return gap > 0
			? `Il reste ${formatEuros(gap)} à répartir.`
			: `Les lignes dépassent le total de ${formatEuros(-gap)}.`;
	}
	for (const line of lines) {
		if (Boolean(line.serviceStart) !== Boolean(line.serviceEnd)) {
			return 'Une période concernée a besoin d’un début et d’une fin.';
		}
		if (line.serviceStart > line.serviceEnd) {
			return 'La fin de la période concernée précède son début.';
		}
	}
	return null;
}

/** Shares a total in proportion to weights, cents never lost: the last share takes the rounding */
export function shareOut(totalCents: number, weights: number[]) {
	const sum = weights.reduce((a, b) => a + b, 0);
	let left = totalCents;
	return weights.map((weight, index) => {
		const share = index === weights.length - 1 ? left : Math.round((totalCents * weight) / sum);
		left -= share;
		return share;
	});
}
