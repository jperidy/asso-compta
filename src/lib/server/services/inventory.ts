import {
	dueStatus,
	shareOf,
	depreciation,
	findInvoices,
	type EquipmentState,
	type Invoice
} from '#lib/domain/inventory';
import type { readEquipmentCsv, readValueCsv } from '#lib/domain/inventory';
import { fiscalYearBounds, today } from '#lib/domain/dates';
import { db, type Tx } from '../db';
import { attach } from './attachments';
import { BusinessError } from '../errors';

export interface EquipmentInput {
	name: string;
	family: string;
	quantity: number;
	state: EquipmentState;
	serialNumber: string;
	location: string;
	acquisitionDate: string;
	dueDate: string;
	notes: string;
}

export interface LineInput {
	label: string;
	family: string;
	date: string;
	amountCents: number;
	years: number;
	accountCode: string;
	purchaseId: number | null;
	transactionId: number | null;
	investmentItemId: number | null;
	notes: string;
}

export interface EventInput {
	date: string;
	kind: 'REPAIR' | 'MAINTENANCE' | 'CHECK' | 'DISPOSAL' | 'OTHER';
	label: string;
	costCents: number | null;
	purchaseId: number | null;
	transactionId: number | null;
	notes: string;
}

const startMonth = async () =>
	(await db().organization.findUnique({ where: { id: 1 } }))?.fiscalYearStartMonth ?? 1;

/** Calendar year in which the fiscal year holding this date starts */
export const fiscalStart = async (date = today()) =>
	Number(fiscalYearBounds(date, await startMonth()).startDate.slice(0, 4));

const withValues = {
	shares: { include: { assetLine: { include: { shares: true } } } }
} as const;

export async function listEquipment(now = today()) {
	const [month, year] = [await startMonth(), await fiscalStart(now)];
	const items = await db().equipment.findMany({
		include: {
			...withValues,
			attachments: { where: { isPhoto: true } }
		},
		orderBy: [{ family: 'asc' }, { name: 'asc' }, { id: 'asc' }]
	});
	return items.map(({ shares, attachments, ...item }) => {
		let valueCents = 0;
		let netCents = 0;
		for (const { assetLine } of shares) {
			const ids = assetLine.shares.map((share) => share.equipmentId);
			valueCents += shareOf(assetLine.amountCents, ids, item.id);
			netCents += shareOf(depreciation(assetLine, year, month).netCents, ids, item.id);
		}
		return {
			...item,
			valueCents,
			netCents,
			photoId: attachments[0]?.id ?? null,
			due: item.state === 'DISPOSED' ? null : dueStatus(item.dueDate, now)
		};
	});
}

export async function getEquipment(id: number, now = today()) {
	const item = await db().equipment.findUnique({
		where: { id },
		include: {
			shares: {
				include: { assetLine: { include: { shares: true, purchase: true, transaction: true } } },
				orderBy: { assetLineId: 'asc' }
			},
			events: {
				include: { purchase: true, transaction: true },
				orderBy: [{ date: 'desc' }, { id: 'desc' }]
			},
			attachments: { orderBy: { id: 'asc' } }
		}
	});
	if (!item) return null;
	const photo = item.attachments.find((file) => file.isPhoto) ?? null;
	const documents = item.attachments.filter((file) => !file.isPhoto);
	const [month, year] = [await startMonth(), await fiscalStart(now)];
	const { shares, ...equipment } = item;
	const lines = shares.map(({ assetLine }) => {
		const ids = assetLine.shares.map((share) => share.equipmentId);
		const state = depreciation(assetLine, year, month);
		return {
			...assetLine,
			sharedBy: ids.length,
			shareCents: shareOf(assetLine.amountCents, ids, id),
			netCents: shareOf(state.netCents, ids, id)
		};
	});
	return {
		...equipment,
		attachments: undefined,
		photo,
		documents,
		lines,
		due: dueStatus(equipment.dueDate, now)
	};
}

async function nextReferences(tx: Tx, count: number) {
	const used = new Set(
		(await tx.equipment.findMany({ select: { reference: true } })).map((e) => e.reference)
	);
	const free: string[] = [];
	for (let number = 1; free.length < count; number++) {
		const reference = `M-${String(number).padStart(4, '0')}`;
		if (!used.has(reference)) free.push(reference);
	}
	return free;
}

export interface InvoiceLink {
	purchaseId: number | null;
	transactionId: number | null;
}

/** Only a link being set is checked: one cancelled since must not block other corrections */
async function checkLink(tx: Tx, link: InvoiceLink, current?: InvoiceLink | null) {
	if (link.purchaseId && link.purchaseId !== current?.purchaseId) {
		const purchase = await tx.purchase.findUnique({ where: { id: link.purchaseId } });
		if (!purchase || purchase.cancelledAt) {
			throw new BusinessError('Cette dépense est introuvable ou annulée.');
		}
	}
	if (link.transactionId && link.transactionId !== current?.transactionId) {
		const operation = await tx.bankTransaction.findUnique({ where: { id: link.transactionId } });
		if (!operation || operation.amountCents >= 0) {
			throw new BusinessError('Cette opération bancaire n’est pas un débit connu.');
		}
	}
}

/**
 * Creates one record, or several identical ones numbered in their name.
 * A value given with them is a single line they share.
 */
export const createEquipment = (
	input: EquipmentInput,
	{ count = 1, value }: { count?: number; value?: LineInput } = {}
) =>
	db().$transaction(async (tx) => {
		if (count < 1 || count > 100) throw new BusinessError('Créez entre 1 et 100 fiches à la fois.');
		const ids: number[] = [];
		for (const [index, reference] of (await nextReferences(tx, count)).entries()) {
			const name = count > 1 ? `${input.name} n° ${index + 1}/${count}` : input.name;
			ids.push((await tx.equipment.create({ data: { ...input, name, reference } })).id);
		}
		const lineId = value ? (await createLine(tx, value, ids)).id : null;
		return { ids, lineId };
	});

export async function updateEquipment(id: number, input: EquipmentInput) {
	await db().equipment.update({ where: { id }, data: input });
}

/** For a record made by mistake: once it has a history, it leaves the inventory instead */
export const deleteEquipment = (id: number) =>
	db().$transaction(async (tx) => {
		const history =
			(await tx.equipmentEvent.count({ where: { equipmentId: id } })) +
			(await tx.attachment.count({ where: { equipmentId: id } }));
		if (history) {
			throw new BusinessError(
				'Cette fiche a un journal ou des documents : passez son état à « Sorti du parc ».'
			);
		}
		await tx.equipment.delete({ where: { id } });
	});

export const saveEvent = (equipmentId: number, input: EventInput, id?: number) =>
	db().$transaction(async (tx) => {
		const current = id ? await tx.equipmentEvent.findFirst({ where: { id, equipmentId } }) : null;
		if (id && !current) throw new BusinessError('Cette ligne du journal n’existe plus.');
		await checkLink(tx, input, current);
		const saved = id
			? await tx.equipmentEvent.update({ where: { id }, data: input })
			: await tx.equipmentEvent.create({ data: { ...input, equipmentId } });
		if (input.kind === 'DISPOSAL') {
			await tx.equipment.update({ where: { id: equipmentId }, data: { state: 'DISPOSED' } });
		}
		return saved.id;
	});

export async function removeEvent(equipmentId: number, id: number) {
	await db().equipmentEvent.deleteMany({ where: { id, equipmentId } });
}

/** The file stays in storage: only its link to the record goes */
export async function removeDocument(equipmentId: number, id: number) {
	await db().attachment.deleteMany({ where: { id, equipmentId } });
}

/** One photo per record: the new one takes the place of the former one */
export async function setPhoto(equipmentId: number, file: File) {
	const photo = await attach({ equipmentId }, file, { isPhoto: true });
	await db().attachment.deleteMany({
		where: { equipmentId, isPhoto: true, id: { not: photo.id } }
	});
}

export async function removePhoto(equipmentId: number) {
	await db().attachment.deleteMany({ where: { equipmentId, isPhoto: true } });
}

async function createLine(tx: Tx, input: LineInput, equipmentIds: number[]) {
	await checkLink(tx, input);
	return tx.assetLine.create({
		data: {
			...input,
			shares: { create: equipmentIds.map((equipmentId) => ({ equipmentId })) }
		}
	});
}

export const saveLine = (input: LineInput, equipmentIds: number[], id?: number) =>
	db().$transaction(async (tx) => {
		const ids = [...new Set(equipmentIds)];
		if ((await tx.equipment.count({ where: { id: { in: ids } } })) !== ids.length) {
			throw new BusinessError('Une des fiches choisies n’existe plus.');
		}
		if (!id) return (await createLine(tx, input, ids)).id;
		const current = await tx.assetLine.findUniqueOrThrow({ where: { id } });
		await checkLink(tx, input, current);
		await tx.assetShare.deleteMany({ where: { assetLineId: id } });
		await tx.assetLine.update({
			where: { id },
			data: { ...input, shares: { create: ids.map((equipmentId) => ({ equipmentId })) } }
		});
		return id;
	});

export async function deleteLine(id: number) {
	await db().assetLine.delete({ where: { id } });
}

export const getLine = (id: number) =>
	db().assetLine.findUnique({ where: { id }, include: { shares: true } });

/** Indicative schedule of the values held during a fiscal year */
export async function assetSchedule(year: number) {
	const month = await startMonth();
	const lines = await db().assetLine.findMany({
		include: { shares: { include: { equipment: true } } },
		orderBy: [{ date: 'asc' }, { id: 'asc' }]
	});
	const rows = lines
		.map((line) => ({ ...line, ...depreciation(line, year, month) }))
		.filter((line) => line.held);
	const total = (pick: (row: (typeof rows)[number]) => number) =>
		rows.reduce((sum, row) => sum + pick(row), 0);
	return {
		rows,
		totals: {
			amountCents: total((row) => row.amountCents),
			yearCents: total((row) => row.yearCents),
			cumulatedCents: total((row) => row.cumulatedCents),
			netCents: total((row) => row.netCents)
		},
		undated: rows.filter((row) => row.years && !row.date).length
	};
}

/** Depreciation typed in the budget for this calendar year, to compare with the schedule */
export async function bookedDepreciation(year: number) {
	const budgets = await db().budget.findMany({
		where: { year, line: { role: 'DEPRECIATION' } }
	});
	const typed = budgets.filter((budget) => budget.actualCents !== null);
	if (!typed.length) return null;
	return -typed.reduce((sum, budget) => sum + budget.actualCents!, 0);
}

/** Purchases booked as fixed assets which no value of the inventory mentions yet */
export const pendingPurchases = () =>
	db().purchase.findMany({
		where: { cancelledAt: null, category: { isAsset: true }, assetLines: { none: {} } },
		include: { contact: true },
		orderBy: [{ invoiceDate: 'desc' }, { id: 'desc' }]
	});

export async function purchaseLinks(purchaseId: number) {
	const [lines, events] = await Promise.all([
		db().assetLine.findMany({
			where: { purchaseId },
			include: { shares: { include: { equipment: true } } }
		}),
		db().equipmentEvent.findMany({ where: { purchaseId }, include: { equipment: true } })
	]);
	return { lines, events };
}

export interface FoundInvoice extends Invoice, InvoiceLink {
	usedBy: string[];
}

const fromPurchase = (purchase: {
	id: number;
	number: string;
	label: string;
	supplierRef: string;
	claimantName: string;
	invoiceDate: string;
	amountCents: number;
	contact: { name: string } | null;
}) => ({
	purchaseId: purchase.id,
	transactionId: null,
	date: purchase.invoiceDate,
	label: purchase.label,
	party: purchase.contact?.name ?? purchase.claimantName,
	reference: [purchase.number, purchase.supplierRef].filter(Boolean).join(' · '),
	amountCents: purchase.amountCents
});

const fromOperation = (operation: {
	id: number;
	date: string;
	label: string;
	reference: string;
	amountCents: number;
}) => ({
	purchaseId: null,
	transactionId: operation.id,
	date: operation.date,
	label: operation.label,
	party: '',
	reference: operation.reference,
	amountCents: -operation.amountCents
});

/** The purchase or bank debit a link points to, for display */
export async function linkedInvoice({ purchaseId, transactionId }: InvoiceLink) {
	if (purchaseId) {
		const purchase = await db().purchase.findUnique({
			where: { id: purchaseId },
			include: { contact: true, category: true }
		});
		if (!purchase) return null;
		const { isAsset, accountCode } = purchase.category;
		return { ...fromPurchase(purchase), accountCode: isAsset ? accountCode : '' };
	}
	if (!transactionId) return null;
	const operation = await db().bankTransaction.findUnique({ where: { id: transactionId } });
	return operation && { ...fromOperation(operation), accountCode: '' };
}

/**
 * Every invoice of every year: recorded purchases, and the bank debits matched to none,
 * which are all there is of the years before the books were kept here.
 */
export async function searchInvoices(search: {
	query?: string;
	year?: number;
	amountCents?: number;
}) {
	const [purchases, operations, lines, events] = await Promise.all([
		db().purchase.findMany({ where: { cancelledAt: null }, include: { contact: true } }),
		db().bankTransaction.findMany({
			where: { amountCents: { lt: 0 }, ignored: false, matches: { none: {} } }
		}),
		db().assetLine.findMany({
			where: { OR: [{ purchaseId: { not: null } }, { transactionId: { not: null } }] },
			include: { shares: { include: { equipment: true } } }
		}),
		db().equipmentEvent.findMany({
			where: { OR: [{ purchaseId: { not: null } }, { transactionId: { not: null } }] },
			include: { equipment: true }
		})
	]);
	const key = (link: InvoiceLink) => `${link.purchaseId}/${link.transactionId}`;
	const uses = new Map<string, Set<string>>();
	const use = (link: InvoiceLink, names: string[]) => {
		const known = uses.get(key(link)) ?? new Set();
		for (const name of names) known.add(name);
		uses.set(key(link), known);
	};
	for (const line of lines)
		use(line, line.shares.length ? line.shares.map((share) => share.equipment.name) : [line.label]);
	for (const event of events) use(event, [event.equipment.name]);
	const all = [...purchases.map(fromPurchase), ...operations.map(fromOperation)];
	const found = findInvoices(all, search);
	return {
		results: found.slice(0, 50).map((invoice): FoundInvoice => ({
			...invoice,
			usedBy: [...(uses.get(key(invoice)) ?? [])]
		})),
		count: found.length,
		years: [...new Set(all.map((invoice) => Number(invoice.date.slice(0, 4))))].sort(
			(a, b) => b - a
		)
	};
}

export type LinkTarget = { kind: 'valeur' | 'journal'; id: number };

/** What an invoice is being searched for: a value or a journal line already recorded */
export async function linkTarget({ kind, id }: LinkTarget) {
	if (kind === 'journal') {
		const event = await db().equipmentEvent.findUnique({
			where: { id },
			include: { equipment: true }
		});
		return (
			event && {
				label: `${event.equipment.name} : ${event.label}`,
				amountCents: event.costCents ?? undefined,
				equipmentId: event.equipmentId as number | null
			}
		);
	}
	const line = await db().assetLine.findUnique({ where: { id }, include: { shares: true } });
	return (
		line && {
			label: line.label,
			amountCents: line.amountCents as number | undefined,
			equipmentId: line.shares.length === 1 ? line.shares[0]!.equipmentId : null
		}
	);
}

export const attachInvoice = ({ kind, id }: LinkTarget, link: InvoiceLink) =>
	db().$transaction(async (tx) => {
		await checkLink(tx, link);
		const data = { purchaseId: link.purchaseId, transactionId: link.transactionId };
		const { count } =
			kind === 'journal'
				? await tx.equipmentEvent.updateMany({ where: { id }, data })
				: await tx.assetLine.updateMany({ where: { id }, data });
		if (!count) throw new BusinessError('La ligne à rattacher n’existe plus.');
	});

export async function formChoices() {
	const [equipment, investments, accounts, categories] = await Promise.all([
		db().equipment.findMany({ orderBy: [{ family: 'asc' }, { name: 'asc' }, { id: 'asc' }] }),
		db().investmentItem.findMany({ orderBy: [{ year: 'asc' }, { label: 'asc' }] }),
		// Intangible and tangible assets only: not their depreciation, nor financial assets
		db().account.findMany({
			where: { active: true, OR: [{ code: { startsWith: '20' } }, { code: { startsWith: '21' } }] },
			orderBy: { code: 'asc' }
		}),
		db().category.findMany({ where: { isAsset: true, active: true }, orderBy: { id: 'asc' } })
	]);
	const usualAccounts = [...new Map(categories.map((c) => [c.accountCode, c])).values()].map(
		(c) => ({
			code: c.accountCode,
			label: c.label.replace(/^Immobilisation\s*:\s*/i, '').replace(/^./, (l) => l.toUpperCase())
		})
	);
	const families = [...new Set(equipment.map((item) => item.family).filter(Boolean))];
	return { equipment, investments, accounts, usualAccounts, families };
}

export async function dueEquipment(now = today()) {
	const items = await db().equipment.findMany({
		where: { dueDate: { not: '' }, state: { not: 'DISPOSED' } },
		orderBy: { dueDate: 'asc' }
	});
	return items.filter((item) => dueStatus(item.dueDate, now));
}

/** Adds what the files describe; references already known are left as they are */
export const importInventory = (
	equipment: ReturnType<typeof readEquipmentCsv>,
	values: ReturnType<typeof readValueCsv>
) =>
	db().$transaction(
		async (tx) => {
			const known = new Map(
				(await tx.equipment.findMany()).map((item) => [item.reference, item.id])
			);
			const result = { equipment: 0, values: 0, skipped: 0 };
			for (const row of equipment) {
				if (known.has(row.reference)) {
					result.skipped++;
					continue;
				}
				known.set(row.reference, (await tx.equipment.create({ data: row })).id);
				result.equipment++;
			}
			const lines = new Set(
				(await tx.assetLine.findMany({ select: { reference: true } })).map((l) => l.reference)
			);
			for (const { equipment: references, ...row } of values) {
				if (lines.has(row.reference)) {
					result.skipped++;
					continue;
				}
				const ids = references.map((reference) => {
					const id = known.get(reference);
					if (!id) {
						throw new BusinessError(
							`Valeur « ${row.reference} » : la fiche « ${reference} » n’existe pas.`
						);
					}
					return id;
				});
				const unlinked = { purchaseId: null, transactionId: null, investmentItemId: null };
				await createLine(tx, { ...row, ...unlinked }, [...new Set(ids)]);
				result.values++;
			}
			return result;
		},
		{ timeout: 120000 }
	);
