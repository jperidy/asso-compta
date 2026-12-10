import { describe, expect, it } from 'vitest';
import { isQueueId, itemKey, queueHref, queueOf, skippedIds } from '#lib/domain/queues';

describe('processing queues', () => {
	it('builds the address of a queue with what was left aside', () => {
		expect(queueHref('depenses-a-payer')).toBe('/traiter/depenses-a-payer');
		expect(queueHref('banque', ['4', '9'])).toBe('/traiter/banque?sauf=4,9');
	});

	it('recognises a queue as the origin of a task', () => {
		expect(queueOf('/traiter/banque?sauf=4,9')).toEqual({ id: 'banque', skipped: ['4', '9'] });
		expect(queueOf('/traiter/banque')).toEqual({ id: 'banque', skipped: [] });
		expect(queueOf('/depenses')).toBeNull();
		expect(queueOf('/traiter/inconnue')).toBeNull();
		expect(queueOf(null)).toBeNull();
	});

	it('keeps only numbers among the items left aside', () => {
		expect(skippedIds('3, 7,x,<script>,12')).toEqual(['3', '7', '12']);
		expect(skippedIds(null)).toEqual([]);
	});

	it('finds the identifier of an item in its path', () => {
		expect(itemKey('/depenses/12')).toBe('12');
		expect(itemKey('/depenses/12/justificatifs')).toBe('12');
		expect(itemKey('/depenses/nouvelle')).toBe('');
	});

	it('only knows its own queues', () => {
		expect(isQueueId('caisse')).toBe(true);
		expect(isQueueId('../../etc')).toBe(false);
	});
});
