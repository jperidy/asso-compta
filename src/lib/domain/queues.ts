export const queuePath = '/traiter';

export const queueIds = [
	'depenses-a-payer',
	'factures-a-encaisser',
	'justificatifs',
	'categories',
	'brouillons',
	'caisse',
	'banque'
] as const;

export type QueueId = (typeof queueIds)[number];

export const isQueueId = (value: string): value is QueueId =>
	(queueIds as readonly string[]).includes(value);

export function skippedIds(value: string | null) {
	return (value ?? '')
		.split(',')
		.map((part) => part.trim())
		.filter((part) => /^\d{1,9}$/.test(part));
}

export const queueHref = (id: QueueId, skipped: string[] = []) =>
	`${queuePath}/${id}${skipped.length ? `?sauf=${skipped.join(',')}` : ''}`;

/** The queue a path belongs to, when the task was started from one */
export function queueOf(origin: string | null) {
	const match = origin?.match(/^\/traiter\/([a-z-]+)(?:\?sauf=([\d,]*))?$/);
	if (!match || !isQueueId(match[1]!)) return null;
	return { id: match[1], skipped: skippedIds(match[2] ?? '') };
}

/** The identifier an item is skipped by: the last number of its path */
export const itemKey = (href: string) => href.match(/(\d+)(?:\/[a-z-]+)?$/)?.[1] ?? '';
