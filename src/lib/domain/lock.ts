import { formatDate } from './dates';

export const isLocked = (date: string, lockedUntil: string) =>
	Boolean(lockedUntil) && date <= lockedUntil;

export const lockMessage = (lockedUntil: string) =>
	`La période est verrouillée jusqu’au ${formatDate(lockedUntil)}. Un administrateur peut la déverrouiller dans Réglages > Verrouillage.`;

/** The last day of each of the `count` months up to and including the one of `from` */
export function monthEnds(from: string, count: number) {
	const year = Number(from.slice(0, 4));
	const month = Number(from.slice(5, 7));
	return Array.from({ length: count }, (_, back) =>
		new Date(Date.UTC(year, month - back, 0)).toISOString().slice(0, 10)
	).map((_, index, all) => all[count - 1 - index]!);
}
