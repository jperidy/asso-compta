import { queueHref, type QueueId } from '#lib/domain/queues';
import { db } from '../db';
import { organizationView } from '../organization';
import { cashBook } from './cash';

interface Queue {
	title: string;
	list: string;
	items: () => Promise<string[]>;
}

const ids = (rows: { id: number }[], path: (id: number) => string) =>
	rows.map((row) => path(row.id));

export const queues: Record<QueueId, Queue> = {
	'depenses-a-payer': {
		title: 'Factures fournisseurs à payer',
		list: '/depenses',
		items: async () =>
			ids(
				await db().purchase.findMany({
					where: { paymentDate: null, cancelledAt: null },
					orderBy: [{ dueDate: 'asc' }, { id: 'asc' }],
					select: { id: true }
				}),
				(id) => `/depenses/${id}`
			)
	},
	'factures-a-encaisser': {
		title: 'Factures clients à encaisser',
		list: '/ventes',
		items: async () =>
			ids(
				await db().salesDocument.findMany({
					where: { kind: 'INVOICE', status: 'ISSUED', externalSystem: '' },
					orderBy: [{ dueDate: 'asc' }, { id: 'asc' }],
					select: { id: true }
				}),
				(id) => `/ventes/${id}`
			)
	},
	justificatifs: {
		title: 'Justificatifs manquants',
		list: '/depenses',
		items: async () =>
			ids(
				await db().purchase.findMany({
					where: {
						cancelledAt: null,
						attachments: { none: {} },
						invoiceDate: { gte: (await organizationView()).receiptsFrom }
					},
					orderBy: { invoiceDate: 'asc' },
					select: { id: true }
				}),
				(id) => `/depenses/${id}/justificatifs`
			)
	},
	categories: {
		title: 'Catégories à vérifier',
		list: '/depenses',
		items: async () =>
			ids(
				await db().purchase.findMany({
					where: { needsReview: true, cancelledAt: null },
					orderBy: { invoiceDate: 'asc' },
					select: { id: true }
				}),
				(id) => `/depenses/${id}/modifier`
			)
	},
	brouillons: {
		title: 'Brouillons à terminer',
		list: '/ventes',
		items: async () =>
			ids(
				await db().salesDocument.findMany({
					where: { status: 'DRAFT' },
					orderBy: { id: 'asc' },
					select: { id: true }
				}),
				(id) => `/ventes/${id}`
			)
	},
	caisse: {
		title: 'Espèces à rattacher',
		list: '/caisse',
		items: async () =>
			(await cashBook()).pending.map((movement) => `/caisse/${movement.sourceId}/rattacher`)
	},
	banque: {
		title: 'Opérations de banque à traiter',
		list: '/banque',
		items: async () =>
			ids(
				await db().bankTransaction.findMany({
					where: { posted: false, ignored: false, archived: false, matches: { none: {} } },
					orderBy: [{ date: 'asc' }, { id: 'asc' }],
					select: { id: true }
				}),
				(id) => `/banque/operations/${id}`
			)
	}
};

export async function remainingIn(id: QueueId, skipped: string[]) {
	const items = await queues[id].items();
	const keep = (href: string) => !skipped.includes(href.match(/(\d+)(?:\/[a-z-]+)?$/)?.[1] ?? '');
	return { all: items, next: items.filter(keep) };
}

export const queueLink = (id: QueueId) => queueHref(id);
