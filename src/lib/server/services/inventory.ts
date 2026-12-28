import {
	assemblyName,
	classLabel,
	dueSoonDays,
	countOperations,
	dueStatus,
	missingDetails,
	operationStatus,
	type Operation,
	shareGap,
	shareOf,
	splitCents,
	depreciation,
	findInvoices,
	type EquipmentState,
	type Invoice
} from '#lib/domain/inventory';
import type { readEquipmentCsv, readValueCsv } from '#lib/domain/inventory';
import { maxAssemblyDepth, type Move } from '#lib/domain/inventory-graph';
import { addDays, fiscalYearBounds, today } from '#lib/domain/dates';
import { formatEuros as formatCents } from '#lib/domain/money';
import { randomBytes } from 'node:crypto';
import { db, type Tx } from '../db';
import { currentActor } from '../actor';
import { attach } from './attachments';
import { room } from './allocation-room';
import { BusinessError } from '../errors';
import { isEnabled } from '#lib/domain/modules';
import { disabledModules } from '../organization';
import { levelOnApp } from '#lib/domain/permissions';
import { isFollowed } from './action-maintenance';
import { finishFromInventory } from './actions';
import { loadBoard } from './team-board';

export interface EquipmentInput {
	name: string;
	kind: string;
	categoryId: number | null;
	fleetId: number | null;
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

export const startMonth = async () =>
	(await db().organization.findUnique({ where: { id: 1 } }))?.fiscalYearStartMonth ?? 1;

/** Calendar year in which the fiscal year holding this date starts */
export const fiscalStart = async (date = today()) =>
	Number(fiscalYearBounds(date, await startMonth()).startDate.slice(0, 4));

const withValues = {
	shares: { include: { assetLine: { include: { shares: true } } } }
} as const;

const classed = {
	category: true,
	fleet: true,
	assembly: { select: { id: true, name: true } }
} as const;

const shareWeights = (shares: { equipmentId: number; amountCents: number | null }[]) =>
	[
		shares.map((share) => share.equipmentId),
		new Map(shares.map((share) => [share.equipmentId, share.amountCents]))
	] as const;

/** Each record with its own share of the values */
export async function listEquipment(now = today()) {
	const [month, year] = [await startMonth(), await fiscalStart(now)];
	const items = await db().equipment.findMany({
		include: {
			...withValues,
			...classed,
			attachments: { where: { isPhoto: true } }
		},
		orderBy: [
			{ category: { name: 'asc' } },
			{ fleet: { name: 'asc' } },
			{ name: 'asc' },
			{ id: 'asc' }
		]
	});
	const due = await upcomingOperations(now);
	return items.map(({ shares, attachments, ...item }) => {
		let valueCents = 0;
		let netCents = 0;
		for (const { assetLine } of shares) {
			const [ids, chosen] = shareWeights(assetLine.shares);
			valueCents += shareOf(assetLine.amountCents, ids, item.id, chosen);
			netCents += shareOf(depreciation(assetLine, year, month).netCents, ids, item.id, chosen);
		}
		return {
			...item,
			valueCents,
			netCents,
			photoId: attachments[0]?.id ?? null,
			todo: countOperations(
				due.filter((operation) => operation.equipmentId === item.id),
				now
			),
			due: item.state === 'DISPOSED' ? null : dueStatus(item.dueDate, now)
		};
	});
}

const followed = {
	select: { id: true, status: true, responsible: { select: { name: true } } }
} as const;

/** Who follows a maintenance; the name only for those who see the actions of the team */
function followerOf(
	action: { id: number; status: string; responsible: { name: string } | null } | null
) {
	if (!action || !isFollowed(action)) return null;
	const visible = levelOnApp(currentActor()?.access, 'actions') !== 'none';
	return { id: action.id, responsible: visible ? (action.responsible?.name ?? '') : '' };
}

export async function getEquipment(id: number, now = today()) {
	const item = await db().equipment.findUnique({
		where: { id },
		include: {
			...classed,
			shares: {
				include: { assetLine: { include: { shares: true, purchase: true, transaction: true } } },
				orderBy: { assetLineId: 'asc' }
			},
			events: {
				include: { purchase: true, transaction: true, action: followed },
				orderBy: [{ date: 'desc' }, { id: 'desc' }]
			},
			attachments: { orderBy: { id: 'asc' } },
			reports: { where: { state: 'OPEN' }, orderBy: { id: 'asc' } }
		}
	});
	if (!item) return null;
	const photo = item.attachments.find((file) => file.isPhoto) ?? null;
	const documents = item.attachments.filter((file) => !file.isPhoto);
	const [month, year] = [await startMonth(), await fiscalStart(now)];
	const { shares, ...equipment } = item;
	const lines = shares.map(({ assetLine }) => {
		const [ids, chosen] = shareWeights(assetLine.shares);
		const state = depreciation(assetLine, year, month);
		return {
			...assetLine,
			sharedBy: ids.length,
			shareCents: shareOf(assetLine.amountCents, ids, id, chosen),
			netCents: shareOf(state.netCents, ids, id, chosen)
		};
	});
	return {
		...equipment,
		events: equipment.events.map((event) => ({ ...event, action: followerOf(event.action) })),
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
async function checkLink(
	tx: Tx,
	link: InvoiceLink,
	current?: InvoiceLink | null,
	cents?: number | null
) {
	if (link.purchaseId && link.purchaseId !== current?.purchaseId) {
		const purchase = await tx.purchase.findUnique({ where: { id: link.purchaseId } });
		if (!purchase || purchase.cancelledAt) {
			throw new BusinessError('Cette dépense est introuvable ou annulée.');
		}
	}
	if (cents) {
		for (const source of [
			link.purchaseId && link.purchaseId !== current?.purchaseId
				? { purchaseId: link.purchaseId, transactionId: null }
				: null,
			link.transactionId && link.transactionId !== current?.transactionId
				? { purchaseId: null, transactionId: link.transactionId }
				: null
		]) {
			if (!source) continue;
			const shared = await tx.costAllocation.count({
				where: source.purchaseId
					? { purchaseId: source.purchaseId }
					: { transactionId: source.transactionId }
			});
			if (shared && Math.abs(cents) > Math.abs((await room(tx, source)).remainingCents)) {
				throw new BusinessError(
					'Ce montant dépasse la part de la dépense qui n’est pas déjà rattachée à du matériel (coûts rattachés) : il serait compté deux fois.'
				);
			}
		}
	}
	if (link.transactionId && link.transactionId !== current?.transactionId) {
		const operation = await tx.bankTransaction.findUnique({ where: { id: link.transactionId } });
		if (!operation || operation.amountCents >= 0) {
			throw new BusinessError('Cette opération bancaire n’est pas un débit connu.');
		}
	}
}

type Classification = Pick<EquipmentInput, 'categoryId' | 'fleetId'>;

/** A fleet brings its category with it */
async function classify(tx: Tx, { categoryId, fleetId }: Classification) {
	if (fleetId) {
		const fleet = await tx.fleet.findUnique({ where: { id: fleetId } });
		if (!fleet) throw new BusinessError('Ce parc n’existe plus.');
		return { categoryId: fleet.categoryId, fleetId };
	}
	if (categoryId && !(await tx.equipmentCategory.count({ where: { id: categoryId } }))) {
		throw new BusinessError('Cette famille n’existe plus.');
	}
	return { categoryId, fleetId: null };
}

/** Puts existing records in a category or a fleet */
export const classifyEquipment = (ids: number[], target: Classification) =>
	db().$transaction(async (tx) => {
		if (!ids.length) throw new BusinessError('Cochez au moins une fiche.');
		const classification = await classify(tx, target);
		const found = await tx.equipment.findMany({ where: { id: { in: ids } } });
		if (found.length !== new Set(ids).size) throw new BusinessError('Une fiche n’existe plus.');
		const inside = found.find((item) => item.assemblyId);
		if (inside) {
			throw new BusinessError(
				`« ${inside.name} » fait partie d’un ensemble : il suit le classement de celui-ci.`
			);
		}
		await tx.equipment.updateMany({ where: { id: { in: ids } }, data: classification });
		return found.length;
	});

/** The classification an ensemble or a record takes when put under a node of the graph */
async function classOf(tx: Tx, to: string): Promise<Classification> {
	if (to === 'sans') return classify(tx, { categoryId: null, fleetId: null });
	const id = Number(to.slice(1));
	return classify(
		tx,
		to.startsWith('f') ? { categoryId: null, fleetId: id } : { categoryId: id, fleetId: null }
	);
}

/** Every ensemble below this one, itself included */
async function assemblyFamily(tx: Tx, id: number) {
	const all = await tx.assembly.findMany({ select: { id: true, parentId: true } });
	const ids = [id];
	for (let index = 0; index < ids.length; index++) {
		for (const each of all) if (each.parentId === ids[index]) ids.push(each.id);
	}
	return ids;
}

/** Levels of ensembles from the top down to this one, itself included */
async function assemblyLevel(tx: Tx, id: number) {
	const all = new Map(
		(await tx.assembly.findMany({ select: { id: true, parentId: true } })).map((a) => [a.id, a])
	);
	let level = 0;
	for (let at = all.get(id); at; at = at.parentId ? all.get(at.parentId) : undefined) level++;
	return level;
}

/** Levels of ensembles from this one down, itself included */
async function assemblyHeight(tx: Tx, id: number) {
	const all = await tx.assembly.findMany({ select: { id: true, parentId: true } });
	const height = (of: number): number =>
		1 + Math.max(0, ...all.filter((each) => each.parentId === of).map((each) => height(each.id)));
	return height(id);
}

async function theAssembly(tx: Tx, id: number) {
	const assembly = await tx.assembly.findUnique({ where: { id } });
	if (!assembly) throw new BusinessError('Cet ensemble n’existe plus.');
	return assembly;
}

const maxNameLength = 450;

const tooLong = () =>
	new BusinessError(`Le nom d’un ensemble fait ${maxNameLength} caractères au plus.`);

const tooDeep = () =>
	new BusinessError(`Les ensembles se rangent sur ${maxAssemblyDepth} niveaux au plus.`);

/** The ensemble, its sub-ensembles and everything they hold follow a new classification */
async function classifyAssembly(tx: Tx, id: number, classification: Classification) {
	const ids = await assemblyFamily(tx, id);
	await tx.assembly.updateMany({ where: { id: { in: ids } }, data: classification });
	await tx.equipment.updateMany({ where: { assemblyId: { in: ids } }, data: classification });
}

/** Puts an ensemble in a classification, or in another ensemble, which gives it its own */
async function placeAssembly(
	tx: Tx,
	id: number,
	place: { parentId: number | null } & Classification
) {
	let classification: Classification;
	if (place.parentId) {
		if (place.parentId === id || (await assemblyFamily(tx, id)).includes(place.parentId)) {
			throw new BusinessError('Un ensemble ne se range pas dans lui-même.');
		}
		const parent = await theAssembly(tx, place.parentId);
		if ((await assemblyLevel(tx, parent.id)) + (await assemblyHeight(tx, id)) > maxAssemblyDepth) {
			throw tooDeep();
		}
		classification = { categoryId: parent.categoryId, fleetId: parent.fleetId };
	} else {
		classification = await classify(tx, place);
	}
	await tx.assembly.update({ where: { id }, data: { parentId: place.parentId } });
	await classifyAssembly(tx, id, classification);
}

/** Puts records in an ensemble: they take its classification */
async function fillAssembly(tx: Tx, assemblyId: number, ids: number[]) {
	const assembly = await theAssembly(tx, assemblyId);
	const found = await tx.equipment.findMany({ where: { id: { in: ids } } });
	if (found.length !== new Set(ids).size) throw new BusinessError('Une fiche n’existe plus.');
	const inside = found.find((item) => item.assemblyId && item.assemblyId !== assemblyId);
	if (inside) {
		throw new BusinessError(
			`« ${inside.name} » fait déjà partie d’un ensemble : retirez-le d’abord de celui-ci.`
		);
	}
	const { categoryId, fleetId } = assembly;
	await tx.equipment.updateMany({
		where: { id: { in: ids } },
		data: { assemblyId, categoryId, fleetId }
	});
}

/** One step of a rearrangement: a fleet into a category, an ensemble or a record into a fleet, a category or an ensemble */
async function moveOne(tx: Tx, { key, to }: Move) {
	if (!/^[fae]\d+$/.test(key) || !/^(sans|[cfa]\d+)$/.test(to)) {
		throw new BusinessError('Ce déplacement n’est pas possible.');
	}
	const id = Number(key.slice(1));
	if (key.startsWith('f')) {
		if (!to.startsWith('c')) throw new BusinessError('Un parc se range dans une famille.');
		const fleet = await tx.fleet.findUnique({ where: { id } });
		if (!fleet) throw new BusinessError('Ce parc n’existe plus.');
		const categoryId = Number(to.slice(1));
		await classify(tx, { categoryId, fleetId: null });
		const others = await tx.fleet.findMany({ where: { categoryId, id: { not: id } } });
		if (others.some((other) => sameName(other.name, fleet.name))) {
			throw new BusinessError(`Un parc « ${fleet.name} » existe déjà dans cette famille.`);
		}
		await tx.fleet.update({ where: { id }, data: { categoryId } });
		await tx.equipment.updateMany({ where: { fleetId: id }, data: { categoryId } });
		await tx.assembly.updateMany({ where: { fleetId: id }, data: { categoryId } });
		return;
	}
	if (key.startsWith('a')) {
		await theAssembly(tx, id);
		if (to.startsWith('a')) {
			return placeAssembly(tx, id, {
				parentId: Number(to.slice(1)),
				categoryId: null,
				fleetId: null
			});
		}
		return placeAssembly(tx, id, { parentId: null, ...(await classOf(tx, to)) });
	}
	if (!(await tx.equipment.count({ where: { id } }))) {
		throw new BusinessError('Cette fiche n’existe plus.');
	}
	if (to.startsWith('a')) {
		await tx.equipment.update({ where: { id }, data: { assemblyId: null } });
		return fillAssembly(tx, Number(to.slice(1)), [id]);
	}
	await tx.equipment.update({
		where: { id },
		data: { assemblyId: null, ...(await classOf(tx, to)) }
	});
}

/**
 * Applies a rearrangement of the graph all at once. A step may depend on another (an ensemble must
 * be moved before what it takes along), so a refused step is tried again after the others; if none
 * can go ahead, nothing is saved.
 */
export const moveInGraph = (moves: Move[]) =>
	db().$transaction(async (tx) => {
		if (!moves.length) throw new BusinessError('Aucun déplacement à appliquer.');
		let pending = moves;
		while (pending.length) {
			const refused: Move[] = [];
			let failure: BusinessError | undefined;
			for (const move of pending) {
				try {
					await moveOne(tx, move);
				} catch (error) {
					if (!(error instanceof BusinessError)) throw error;
					failure ??= error;
					refused.push(move);
				}
			}
			if (refused.length === pending.length) throw failure;
			pending = refused;
		}
		return moves.length;
	});

export interface AssemblyInput {
	name: string;
	notes: string;
}

/**
 * A new ensemble in a fleet, a family or another ensemble, with the records it groups. Without a
 * name, it is called after them: the name is easy to change afterwards.
 */
export const createAssembly = (
	input: AssemblyInput,
	place: { parentId: number | null } & Classification,
	equipmentIds: number[]
) =>
	db().$transaction(async (tx) => {
		const ids = [...new Set(equipmentIds)];
		const members = await tx.equipment.findMany({
			where: { id: { in: ids } },
			orderBy: [{ name: 'asc' }, { id: 'asc' }]
		});
		if (members.length !== ids.length) throw new BusinessError('Une fiche n’existe plus.');
		const name = input.name.trim() || assemblyName(members.map((member) => member.name));
		if (!name) throw new BusinessError('Donnez un nom à l’ensemble.');
		if (name.length > maxNameLength) throw tooLong();
		let classification: Classification;
		if (place.parentId) {
			const parent = await theAssembly(tx, place.parentId);
			if ((await assemblyLevel(tx, parent.id)) >= maxAssemblyDepth) throw tooDeep();
			classification = { categoryId: parent.categoryId, fleetId: parent.fleetId };
		} else {
			classification = await classify(tx, place);
		}
		const created = await tx.assembly.create({
			data: { name, notes: input.notes, parentId: place.parentId, ...classification }
		});
		if (ids.length) await fillAssembly(tx, created.id, ids);
		return created.id;
	});

/** Name and notes, and where it is filed when `place` is given: all or nothing */
export const updateAssembly = (
	id: number,
	input: AssemblyInput,
	place?: { parentId: number | null } & Classification
) =>
	db().$transaction(async (tx) => {
		await theAssembly(tx, id);
		const name = input.name.trim();
		if (!name) throw new BusinessError('Donnez un nom à l’ensemble.');
		if (name.length > maxNameLength) throw tooLong();
		await tx.assembly.update({ where: { id }, data: { name, notes: input.notes } });
		if (place) await placeAssembly(tx, id, place);
	});

/** Where an ensemble sits: in a fleet or a family, or inside another ensemble */
export const moveAssembly = (id: number, place: { parentId: number | null } & Classification) =>
	db().$transaction((tx) => placeAssembly(tx, id, place));

export const addToAssembly = (id: number, ids: number[]) =>
	db().$transaction(async (tx) => {
		if (!ids.length) throw new BusinessError('Cochez au moins une fiche.');
		await fillAssembly(tx, id, ids);
	});

/** Puts a record in an ensemble, or takes it out (it stays where the ensemble was filed) */
export const setAssembly = (id: number, assemblyId: number | null) =>
	db().$transaction(async (tx) => {
		if (!(await tx.equipment.count({ where: { id } }))) {
			throw new BusinessError('Cette fiche n’existe plus.');
		}
		if (assemblyId) {
			await tx.equipment.update({ where: { id }, data: { assemblyId: null } });
			await fillAssembly(tx, assemblyId, [id]);
		} else {
			await tx.equipment.update({ where: { id }, data: { assemblyId: null } });
		}
	});

/** What it held stays: records and sub-ensembles go up one level, where the ensemble was filed */
export const dissolveAssembly = (id: number) =>
	db().$transaction(async (tx) => {
		const assembly = await theAssembly(tx, id);
		await tx.equipment.updateMany({
			where: { assemblyId: id },
			data: { assemblyId: assembly.parentId }
		});
		await tx.assembly.updateMany({
			where: { parentId: id },
			data: { parentId: assembly.parentId }
		});
		await tx.assembly.delete({ where: { id } });
	});

/**
 * Creates one record, or several identical ones numbered in their name.
 * A value given with them is a single line they share.
 */
export const createEquipment = (
	input: EquipmentInput,
	{ count = 1, value, assemblyId }: { count?: number; value?: LineInput; assemblyId?: number } = {}
) =>
	db().$transaction(async (tx) => {
		if (count < 1 || count > 100) throw new BusinessError('Créez entre 1 et 100 fiches à la fois.');
		const assembly = assemblyId ? await theAssembly(tx, assemblyId) : null;
		const classification = await classify(tx, assembly ?? input);
		const data = { ...input, ...classification, assemblyId: assembly?.id ?? null };
		const ids: number[] = [];
		for (const [index, reference] of (await nextReferences(tx, count)).entries()) {
			const name = !input.name
				? reference
				: count > 1
					? `${input.name} n° ${index + 1}/${count}`
					: input.name;
			ids.push((await tx.equipment.create({ data: { ...data, name, reference } })).id);
		}
		const category = classification.categoryId
			? await tx.equipmentCategory.findUnique({ where: { id: classification.categoryId } })
			: null;
		const lineId = value
			? (await createLine(tx, { ...value, family: value.family || (category?.name ?? '') }, ids)).id
			: null;
		return { ids, lineId };
	});

/**
 * A record that stands for a lot becomes one record per article. The first keeps the journal, the documents
 * and the reference; the others copy where it is filed and join each value it shared, which is then split
 * among them all.
 */
export const splitEquipment = (id: number) =>
	db().$transaction(async (tx) => {
		const item = await tx.equipment.findUnique({
			where: { id },
			include: { shares: true }
		});
		if (!item) throw new BusinessError('Cette fiche n’existe plus.');
		const count = item.quantity;
		if (count < 2) throw new BusinessError('Cette fiche ne compte qu’un article.');
		if (count > 100)
			throw new BusinessError('Séparez d’abord ce lot : 100 fiches au plus à la fois.');
		const {
			kind,
			categoryId,
			fleetId,
			assemblyId,
			state,
			location,
			acquisitionDate,
			dueDate,
			notes
		} = item;
		const fields = {
			kind,
			categoryId,
			fleetId,
			assemblyId,
			state,
			location,
			acquisitionDate,
			dueDate,
			notes
		};
		const base = item.name === item.reference ? '' : item.name;
		const name = (number: number) => (base ? `${base} n° ${number}/${count}` : '');
		const references = await nextReferences(tx, count - 1);
		const ids = [id];
		for (const [index, reference] of references.entries()) {
			const created = await tx.equipment.create({
				data: {
					...fields,
					quantity: 1,
					serialNumber: '',
					name: name(index + 2) || reference,
					reference
				}
			});
			ids.push(created.id);
		}
		await tx.equipment.update({
			where: { id },
			data: { quantity: 1, name: name(1) || item.name }
		});
		for (const { assetLineId } of item.shares) {
			await tx.assetShare.createMany({
				data: ids.slice(1).map((equipmentId) => ({ assetLineId, equipmentId }))
			});
		}
		return ids;
	});

export const updateEquipment = (id: number, input: EquipmentInput) =>
	db().$transaction(async (tx) => {
		const { assembly } = await tx.equipment.findUniqueOrThrow({
			where: { id },
			include: { assembly: true }
		});
		const classification = await classify(tx, assembly ?? input);
		const current = await tx.equipment.findUniqueOrThrow({ where: { id } });
		await tx.equipment.update({
			where: { id },
			data: { ...input, name: input.name || current.reference, ...classification }
		});
	});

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

/** The action owns the date and the end of the maintenance it follows */
async function refuseFollowed(equipmentId: number, id: number) {
	const line = await db().equipmentEvent.findFirst({
		where: { id, equipmentId, planned: true },
		select: { action: { select: { status: true } } }
	});
	if (line && isFollowed(line.action) && isEnabled('/actions', await disabledModules())) {
		throw new BusinessError(
			'Cette maintenance est confiée à quelqu’un : changez l’action dans Équipe.'
		);
	}
}

export async function saveEvent(equipmentId: number, input: EventInput, id?: number) {
	if (id) await refuseFollowed(equipmentId, id);
	return db().$transaction(async (tx) => {
		const current = id ? await tx.equipmentEvent.findFirst({ where: { id, equipmentId } }) : null;
		if (id && !current) throw new BusinessError('Cette ligne du journal n’existe plus.');
		await checkLink(tx, input, current, input.costCents);
		if (current?.planned && input.kind === 'DISPOSAL') {
			throw new BusinessError('Une sortie du parc se note une fois faite.');
		}
		const saved = id
			? await tx.equipmentEvent.update({ where: { id }, data: input })
			: await tx.equipmentEvent.create({ data: { ...input, equipmentId } });
		if (input.kind === 'DISPOSAL') {
			await tx.equipment.update({ where: { id: equipmentId }, data: { state: 'DISPOSED' } });
		}
		return saved.id;
	});
}

/**
 * The same line in the journal of each record. A cost is split among them in equal parts, to adjust
 * afterwards (`eventSplit`); an invoice is linked to each line.
 */
export const addEvents = (equipmentIds: number[], input: EventInput) =>
	db().$transaction(async (tx) => {
		const ids = [...new Set(equipmentIds)];
		if (!ids.length) throw new BusinessError('Cochez au moins un matériel.');
		if ((await tx.equipment.count({ where: { id: { in: ids } } })) !== ids.length) {
			throw new BusinessError('Un des matériels choisis n’existe plus.');
		}
		await checkLink(tx, input, null, input.costCents);
		const shareGroup = ids.length > 1 && input.costCents ? randomBytes(12).toString('hex') : null;
		const costs = input.costCents ? splitCents(input.costCents, ids.length) : [];
		const created: number[] = [];
		for (const [index, equipmentId] of ids.entries()) {
			const data = {
				...input,
				equipmentId,
				shareGroup,
				costCents: costs[index] ?? input.costCents
			};
			created.push((await tx.equipmentEvent.create({ data })).id);
			if (input.kind === 'DISPOSAL') {
				await tx.equipment.update({ where: { id: equipmentId }, data: { state: 'DISPOSED' } });
			}
		}
		return created;
	});

/** The lines made together from one cost, with the item each belongs to */
export async function eventSplit(equipmentId: number, eventId: number) {
	const event = await db().equipmentEvent.findFirst({ where: { id: eventId, equipmentId } });
	if (!event?.shareGroup) return null;
	const lines = await db().equipmentEvent.findMany({
		where: { shareGroup: event.shareGroup },
		include: { equipment: true },
		orderBy: { equipmentId: 'asc' }
	});
	return {
		event,
		totalCents: lines.reduce((sum, line) => sum + (line.costCents ?? 0), 0),
		parts: lines.map((line) => ({
			eventId: line.id,
			equipmentId: line.equipmentId,
			name: line.equipment.name,
			reference: line.equipment.reference,
			cents: line.costCents ?? 0
		}))
	};
}

/** Adjusts what each line of a split cost takes: the total stays what it was */
export const splitEvents = (equipmentId: number, eventId: number, amounts: Map<number, number>) =>
	db().$transaction(async (tx) => {
		const event = await tx.equipmentEvent.findFirst({ where: { id: eventId, equipmentId } });
		if (!event?.shareGroup) throw new BusinessError('Cette ligne du journal n’existe plus.');
		const lines = await tx.equipmentEvent.findMany({ where: { shareGroup: event.shareGroup } });
		if (lines.some((line) => !amounts.has(line.id))) {
			throw new BusinessError('Indiquez un montant pour chaque fiche.');
		}
		const chosen = lines.map((line) => amounts.get(line.id)!);
		if (chosen.some((cents) => cents < 0)) {
			throw new BusinessError('Un montant ne peut pas être négatif.');
		}
		const total = lines.reduce((sum, line) => sum + (line.costCents ?? 0), 0);
		const gap = shareGap(total, chosen);
		if (gap) {
			throw new BusinessError(
				`Les montants font ${gap > 0 ? `${formatCents(gap)} de trop` : `${formatCents(-gap)} de moins`} que le coût (${formatCents(total)}).`
			);
		}
		for (const line of lines) {
			await tx.equipmentEvent.update({
				where: { id: line.id },
				data: { costCents: amounts.get(line.id)! }
			});
		}
	});

export async function removeEvent(equipmentId: number, id: number) {
	await refuseFollowed(equipmentId, id);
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
	await checkLink(tx, input, null, input.transactionId ? input.amountCents : null);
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
		await checkLink(tx, input, current, input.transactionId ? input.amountCents : null);
		const before = await tx.assetShare.findMany({ where: { assetLineId: id } });
		// An adjusted split stays while the value and the items it covers are the same
		const keep =
			input.amountCents === current.amountCents &&
			before.length === ids.length &&
			before.every((share) => ids.includes(share.equipmentId));
		await tx.assetShare.deleteMany({ where: { assetLineId: id } });
		await tx.assetLine.update({
			where: { id },
			data: {
				...input,
				shares: {
					create: ids.map((equipmentId) => ({
						equipmentId,
						amountCents: keep
							? (before.find((share) => share.equipmentId === equipmentId)?.amountCents ?? null)
							: null
					}))
				}
			}
		});
		return id;
	});

/** The items a value covers and what each takes of it (equal parts until adjusted), for the split page */
export async function lineSplit(id: number) {
	const line = await db().assetLine.findUnique({
		where: { id },
		include: { shares: { include: { equipment: true }, orderBy: { equipmentId: 'asc' } } }
	});
	if (!line) return null;
	const [ids, chosen] = shareWeights(line.shares);
	return {
		line,
		parts: line.shares.map((share) => ({
			equipmentId: share.equipmentId,
			name: share.equipment.name,
			reference: share.equipment.reference,
			cents: shareOf(line.amountCents, ids, share.equipmentId, chosen)
		}))
	};
}

/** Adjusts what each item takes of a value: the amounts must add up to the whole value */
export const splitLine = (id: number, amounts: Map<number, number> | null) =>
	db().$transaction(async (tx) => {
		const line = await tx.assetLine.findUnique({ where: { id }, include: { shares: true } });
		if (!line) throw new BusinessError('Cette valeur n’existe plus.');
		const ids = line.shares.map((share) => share.equipmentId);
		if (!amounts) {
			await tx.assetShare.updateMany({ where: { assetLineId: id }, data: { amountCents: null } });
			return;
		}
		if (ids.some((each) => !amounts.has(each))) {
			throw new BusinessError('Indiquez un montant pour chaque fiche.');
		}
		const chosen = ids.map((each) => amounts.get(each)!);
		if (chosen.some((cents) => cents < 0)) {
			throw new BusinessError('Un montant ne peut pas être négatif.');
		}
		const gap = shareGap(line.amountCents, chosen);
		if (gap) {
			throw new BusinessError(
				`Les montants font ${gap > 0 ? `${formatCents(gap)} de trop` : `${formatCents(-gap)} de moins`} que la valeur (${formatCents(line.amountCents)}).`
			);
		}
		for (const equipmentId of ids) {
			await tx.assetShare.update({
				where: { assetLineId_equipmentId: { assetLineId: id, equipmentId } },
				data: { amountCents: amounts.get(equipmentId)! }
			});
		}
	});

export async function deleteLine(id: number) {
	const grant = await db().grantAsset.findFirst({
		where: { assetLineId: id },
		include: { grant: true }
	});
	if (grant) {
		throw new BusinessError(
			`La subvention « ${grant.grant.label} » finance ce bien : détachez-la d’abord (Comptabilité > Subventions).`
		);
	}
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
export async function linkedInvoice({ purchaseId, transactionId }: InvoiceLink, position?: number) {
	if (purchaseId) {
		const purchase = await db().purchase.findUnique({
			where: { id: purchaseId },
			include: {
				contact: true,
				category: true,
				lines: { include: { category: true }, orderBy: { position: 'asc' } }
			}
		});
		if (!purchase) return null;
		const lines = purchase.lines.map((line) => ({
			position: line.position,
			label: line.label,
			category: line.category.label,
			isAsset: line.category.isAsset,
			amountCents: line.amountCents
		}));
		// An invoice split into several natures gives a value only for what is immobilised
		const chosen = lines.find((line) => line.position === position);
		const assets = lines.filter((line) => line.isAsset);
		const valueCents = chosen
			? chosen.amountCents
			: lines.length > 1 && assets.length
				? assets.reduce((sum, line) => sum + line.amountCents, 0)
				: purchase.amountCents;
		const asset = chosen?.isAsset ? chosen : assets[0];
		const accountCode = asset
			? purchase.lines.find((line) => line.position === asset.position)!.category.accountCode
			: purchase.category.isAsset
				? purchase.category.accountCode
				: '';
		return {
			...fromPurchase(purchase),
			accountCode,
			valueCents,
			lines: lines.length > 1 ? lines : [],
			chosenLine: chosen?.position ?? null
		};
	}
	if (!transactionId) return null;
	const operation = await db().bankTransaction.findUnique({ where: { id: transactionId } });
	return (
		operation && {
			...fromOperation(operation),
			accountCode: '',
			valueCents: -operation.amountCents,
			lines: [],
			chosenLine: null
		}
	);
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

/** Every ensemble, with the chain of ensembles above it and how many levels deep it sits */
export async function listAssemblies() {
	const all = await db().assembly.findMany({
		include: { category: true, fleet: true },
		orderBy: [{ name: 'asc' }, { id: 'asc' }]
	});
	const byId = new Map(all.map((assembly) => [assembly.id, assembly]));
	return all.map((assembly) => {
		const chain: { id: number; name: string }[] = [];
		for (let at: (typeof all)[number] | undefined = assembly; at;) {
			chain.unshift({ id: at.id, name: at.name });
			at = at.parentId ? byId.get(at.parentId) : undefined;
		}
		return {
			...assembly,
			chain,
			level: chain.length,
			path: chain.map((each) => each.name).join(' › ')
		};
	});
}

export const getAssembly = (id: number) =>
	db().assembly.findUnique({ where: { id }, include: { category: true, fleet: true } });

/** The ensembles a record can be put in, with where each one is filed */
export async function assemblyChoices() {
	return (await listAssemblies())
		.filter((assembly) => assembly.level <= maxAssemblyDepth)
		.map((assembly): [string, string] => [
			String(assembly.id),
			[classLabel(assembly), assembly.path].filter(Boolean).join(' · ')
		]);
}

/**
 * Where an ensemble can be filed: not classified, in a family or a park, or in another ensemble. For one that
 * exists, it leaves out itself and what it holds, and what would make the ensembles too deep.
 */
export async function placeChoices(assemblyId?: number) {
	const [classes, all] = await Promise.all([classChoices(), listAssemblies()]);
	const own = assemblyId ? (all.find((assembly) => assembly.id === assemblyId) ?? null) : null;
	const inside = (assembly: (typeof all)[number]) =>
		own !== null && assembly.chain.some((link) => link.id === own.id);
	const levels = own ? Math.max(...all.filter(inside).map((a) => a.level)) - own.level + 1 : 1;
	return [
		...classes,
		...all
			.filter((assembly) => !inside(assembly) && assembly.level + levels <= maxAssemblyDepth)
			.map((assembly): [string, string] => [
				`a${assembly.id}`,
				`Ensemble : ${[classLabel(assembly), assembly.path].filter(Boolean).join(' · ')}`
			])
	];
}

/** Categories and their fleets, by name */
export const classification = () =>
	db().equipmentCategory.findMany({
		include: {
			fleets: { orderBy: { name: 'asc' }, include: { _count: { select: { equipment: true } } } },
			_count: { select: { equipment: true } }
		},
		orderBy: { name: 'asc' }
	});

/** The records filed directly in a family, by name: what a family without fleets holds */
export const looseEquipment = (categoryIds: number[]) =>
	db().equipment.findMany({
		where: { categoryId: { in: categoryIds }, fleetId: null, assemblyId: null },
		select: { id: true, name: true, categoryId: true },
		orderBy: { name: 'asc' }
	});

/** The ensembles filed directly in a family, outside any park and any other ensemble */
export const looseAssemblies = (categoryIds: number[]) =>
	db().assembly.findMany({
		where: { categoryId: { in: categoryIds }, fleetId: null, parentId: null },
		select: { id: true, name: true, categoryId: true },
		orderBy: { name: 'asc' }
	});

export async function classChoices() {
	const options: [string, string][] = [['', 'Non classé']];
	for (const category of await classification()) {
		options.push([`c${category.id}`, category.name]);
		for (const fleet of category.fleets) {
			options.push([`f${fleet.id}`, `${category.name} · ${fleet.name}`]);
		}
	}
	return options;
}

const sameName = (a: string, b: string) => a.toLocaleLowerCase('fr') === b.toLocaleLowerCase('fr');

export const saveCategory = (name: string, id?: number) =>
	db().$transaction(async (tx) => {
		const others = await tx.equipmentCategory.findMany({ where: { id: { not: id ?? 0 } } });
		if (others.some((other) => sameName(other.name, name))) {
			throw new BusinessError(`La famille « ${name} » existe déjà.`);
		}
		if (id) await tx.equipmentCategory.update({ where: { id }, data: { name } });
		else await tx.equipmentCategory.create({ data: { name } });
	});

export const deleteCategory = (id: number) =>
	db().$transaction(async (tx) => {
		const used =
			(await tx.equipment.count({ where: { categoryId: id } })) +
			(await tx.assembly.count({ where: { categoryId: id } })) +
			(await tx.fleet.count({ where: { categoryId: id } }));
		if (used) {
			throw new BusinessError(
				'Cette famille a des fiches, des ensembles ou des parcs : déplacez-les d’abord.'
			);
		}
		await tx.equipmentCategory.delete({ where: { id } });
	});

export const saveFleet = (name: string, categoryId: number, id?: number) =>
	db().$transaction(async (tx) => {
		await classify(tx, { categoryId, fleetId: null });
		const others = await tx.fleet.findMany({ where: { categoryId, id: { not: id ?? 0 } } });
		if (others.some((other) => sameName(other.name, name))) {
			throw new BusinessError(`Le parc « ${name} » existe déjà dans cette famille.`);
		}
		if (!id) {
			return tx.fleet.create({ data: { name, categoryId } });
		}
		const fleet = await tx.fleet.update({ where: { id }, data: { name, categoryId } });
		await tx.equipment.updateMany({ where: { fleetId: id }, data: { categoryId } });
		await tx.assembly.updateMany({ where: { fleetId: id }, data: { categoryId } });
		return fleet;
	});

/** The records stay in the category, without a fleet */
export const deleteFleet = (id: number) =>
	db().$transaction(async (tx) => {
		await tx.equipment.updateMany({ where: { fleetId: id }, data: { fleetId: null } });
		await tx.assembly.updateMany({ where: { fleetId: id }, data: { fleetId: null } });
		await tx.fleet.delete({ where: { id } });
	});

export async function formChoices() {
	const [equipment, investments, accounts, categories] = await Promise.all([
		db().equipment.findMany({
			include: classed,
			orderBy: [{ name: 'asc' }, { id: 'asc' }]
		}),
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
	const families = (await classification()).map((category) => category.name);
	return {
		equipment: equipment.map((item) => ({
			...item,
			name: item.assembly ? `${item.name} (${item.assembly.name})` : item.name,
			group: classLabel(item)
		})),
		investments,
		accounts,
		usualAccounts,
		families
	};
}

/** Everything still to do, the most urgent first; equipment which left has nothing left */
export async function operations({ until = '' } = {}): Promise<Operation[]> {
	const present = { state: { not: 'DISPOSED' } } as const;
	const [events, dated] = await Promise.all([
		db().equipmentEvent.findMany({
			where: { planned: true, equipment: present },
			include: {
				equipment: { include: classed },
				action: followed
			}
		}),
		db().equipment.findMany({ where: { ...present, dueDate: { not: '' } }, include: classed })
	]);
	const about = (item: (typeof dated)[number]) => ({
		equipmentId: item.id,
		equipment: item.name,
		group: classLabel(item)
	});
	return [
		...events.map((event) => ({
			...about(event.equipment),
			eventId: event.id,
			kind: event.kind,
			label: event.label,
			date: event.date,
			action: followerOf(event.action)
		})),
		...dated.map((item) => ({
			...about(item),
			eventId: null,
			kind: '',
			label: 'Échéance de la fiche',
			date: item.dueDate
		}))
	]
		.filter((operation) => !until || operation.date <= until)
		.sort((a, b) => a.date.localeCompare(b.date) || a.equipment.localeCompare(b.equipment, 'fr'));
}

/** What is late, or expected within the notice period */
export const upcomingOperations = (now = today()) =>
	operations({ until: addDays(now, dueSoonDays) });

export interface PlanInput {
	date: string;
	kind: 'REPAIR' | 'MAINTENANCE' | 'CHECK' | 'OTHER';
	label: string;
	notes: string;
}

/** Writes the same coming operation in the journal of each record */
export const planMaintenance = (input: PlanInput, equipmentIds: number[], now = today()) =>
	db().$transaction(async (tx) => {
		const ids = [...new Set(equipmentIds)];
		if (!ids.length) throw new BusinessError('Cochez au moins un matériel.');
		if (operationStatus(input.date, now) === 'late') {
			throw new BusinessError('Une maintenance se prévoit à partir d’aujourd’hui.');
		}
		const found = await tx.equipment.count({
			where: { id: { in: ids }, state: { not: 'DISPOSED' } }
		});
		if (found !== ids.length) {
			throw new BusinessError('Un des matériels choisis n’existe plus ou est sorti du parc.');
		}
		for (const equipmentId of ids) {
			await tx.equipmentEvent.create({ data: { ...input, equipmentId, planned: true } });
		}
		return ids.length;
	});

/** The same operation expected the same day on other records */
export async function plannedTogether(eventId: number) {
	const event = await db().equipmentEvent.findUnique({ where: { id: eventId } });
	if (!event?.planned) return [];
	const { date, kind, label } = event;
	return db().equipmentEvent.findMany({
		where: {
			planned: true,
			date,
			kind,
			label,
			id: { not: eventId },
			equipment: { state: { not: 'DISPOSED' } }
		},
		include: { equipment: true },
		orderBy: { equipment: { name: 'asc' } }
	});
}

export interface DoneInput extends InvoiceLink {
	date: string;
	costCents: number | null;
	notes: string;
}

/**
 * A planned operation becomes a line of the journal. With `together`, the same one on other
 * records is closed too; cost and invoice stay on the record at hand.
 */
export async function completeMaintenance(
	equipmentId: number,
	eventId: number,
	input: DoneInput,
	{ together = false, now = today() } = {}
) {
	if (input.date > now) throw new BusinessError('La date ne peut pas être future.');
	const others = together ? await plannedTogether(eventId) : [];
	const planned = await db().equipmentEvent.findUnique({ where: { id: eventId } });
	const actionIds = [planned, ...others].flatMap((line) => line?.actionId ?? []);
	const board = actionIds.length ? await loadBoard(null, now) : null;
	return db().$transaction(async (tx) => {
		const current = await tx.equipmentEvent.findFirst({
			where: { id: eventId, equipmentId, planned: true }
		});
		if (!current) throw new BusinessError('Cette maintenance n’est plus à faire.');
		await checkLink(tx, input, null, input.costCents);
		const ids = [eventId, ...others.map((other) => other.id)];
		// Done while its action was called off: that action, opened again, has nothing to do with it
		await tx.equipmentEvent.updateMany({
			where: { id: { in: ids }, action: { status: 'CANCELLED' } },
			data: { actionId: null }
		});
		await tx.equipmentEvent.update({
			where: { id: eventId },
			data: { ...input, planned: false }
		});
		await tx.equipmentEvent.updateMany({
			where: { id: { in: others.map((other) => other.id) }, planned: true },
			data: { date: input.date, planned: false }
		});
		if (board) await finishFromInventory(tx, board, actionIds, input.date, now);
		return others.length + 1;
	});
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
			const categories = await tx.equipmentCategory.findMany({ include: { fleets: true } });
			const classFor = async (categoryName: string, fleetName: string) => {
				if (!categoryName) return { categoryId: null, fleetId: null };
				let category = categories.find((each) => sameName(each.name, categoryName));
				if (!category) {
					const data = { name: categoryName };
					category = { ...(await tx.equipmentCategory.create({ data })), fleets: [] };
					categories.push(category);
				}
				if (!fleetName) return { categoryId: category.id, fleetId: null };
				let fleet = category.fleets.find((each) => sameName(each.name, fleetName));
				if (!fleet) {
					const data = { name: fleetName, categoryId: category.id };
					fleet = await tx.fleet.create({ data });
					category.fleets.push(fleet);
				}
				return { categoryId: category.id, fleetId: fleet.id };
			};
			// An ensemble named in the file is made once for the records of one place
			const assemblies = new Map<string, number>();
			for (const { category, fleet, assembly, ...row } of equipment) {
				if (known.has(row.reference)) {
					result.skipped++;
					continue;
				}
				const classification = await classFor(category, fleet);
				let assemblyId: number | null = null;
				if (assembly) {
					const where = `${classification.categoryId}/${classification.fleetId}/${assembly.toLocaleLowerCase('fr')}`;
					assemblyId =
						assemblies.get(where) ??
						(
							await tx.assembly.findFirst({
								where: { ...classification, parentId: null, name: assembly }
							})
						)?.id ??
						(await tx.assembly.create({ data: { name: assembly, ...classification } })).id;
					assemblies.set(where, assemblyId);
				}
				const created = await tx.equipment.create({
					data: { ...row, ...classification, assemblyId }
				});
				known.set(row.reference, created.id);
				result.equipment++;
			}
			const lines = new Set(
				(await tx.assetLine.findMany({ select: { reference: true } })).map((l) => l.reference)
			);
			for (const { equipment: references, purchase: number, ...row } of values) {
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
				const purchase = number ? await tx.purchase.findFirst({ where: { number } }) : null;
				if (number && !purchase) {
					throw new BusinessError(
						`Valeur « ${row.reference} » : la dépense « ${number} » n’existe pas.`
					);
				}
				const links = {
					purchaseId: purchase?.id ?? null,
					transactionId: null,
					investmentItemId: null
				};
				await createLine(tx, { ...row, ...links }, [...new Set(ids)]);
				result.values++;
			}
			return result;
		},
		{ timeout: 120000 }
	);

/** The records to complete, in the order of the list, without those set aside for now */
export async function incompleteEquipment(skipped: number[] = []) {
	const items = await listEquipment();
	return items
		.map((item) => ({ item, missing: missingDetails(item) }))
		.filter(({ item, missing }) => missing.length > 0 && !skipped.includes(item.id));
}

export async function fillEquipment(id: number, input: { serialNumber: string; photo?: File }) {
	if (!input.serialNumber.trim() && !input.photo) {
		throw new BusinessError('Indiquez le numéro de série ou ajoutez une photo.');
	}
	if (input.serialNumber.trim()) {
		await db().equipment.update({
			where: { id },
			data: { serialNumber: input.serialNumber.trim() }
		});
	}
	if (input.photo) await setPhoto(id, input.photo);
}

const newCode = () => randomBytes(6).toString('base64url');

/** What the QR code carries; made the first time it is asked for, and kept */
export async function publicCodes(ids: number[]) {
	const found = await db().equipment.findMany({
		where: { id: { in: ids } },
		select: { id: true, publicCode: true }
	});
	const codes = new Map<number, string>();
	for (const { id, publicCode } of found) {
		if (publicCode) {
			codes.set(id, publicCode);
			continue;
		}
		const code = newCode();
		await db().equipment.updateMany({
			where: { id, publicCode: null },
			data: { publicCode: code }
		});
		const saved = await db().equipment.findUniqueOrThrow({ where: { id } });
		codes.set(id, saved.publicCode!);
	}
	return codes;
}

/** What anyone holding the QR code may see: nothing about money, people or documents */
export async function publicEquipment(code: string) {
	if (!/^[\w-]{8}$/.test(code)) return null;
	const item = await db().equipment.findUnique({
		where: { publicCode: code },
		include: classed
	});
	if (!item) return null;
	return {
		id: item.id,
		reference: item.reference,
		name: item.name,
		group: classLabel(item),
		state: item.state
	};
}

const openReportsPerItem = 10;

export async function reportProblem(equipmentId: number, description: string, author: string) {
	const item = await db().equipment.findUnique({ where: { id: equipmentId } });
	if (!item || item.state === 'DISPOSED') throw new BusinessError('Ce matériel n’existe plus.');
	const open = await db().equipmentReport.findMany({
		where: { equipmentId, state: 'OPEN' }
	});
	if (open.some((report) => report.description === description)) return;
	if (open.length >= openReportsPerItem) {
		throw new BusinessError(
			'Ce matériel a déjà plusieurs signalements : l’équipe en est informée.'
		);
	}
	await db().equipmentReport.create({ data: { equipmentId, description, author } });
}

export const openReports = () =>
	db().equipmentReport.findMany({
		where: { state: 'OPEN', equipment: { state: { not: 'DISPOSED' } } },
		include: { equipment: true },
		orderBy: { id: 'asc' }
	});

export const countOpenReports = () =>
	db().equipmentReport.count({
		where: { state: 'OPEN', equipment: { state: { not: 'DISPOSED' } } }
	});

export async function closeReport(id: number, state: 'HANDLED' | 'DISMISSED') {
	await db().equipmentReport.updateMany({
		where: { id, state: 'OPEN' },
		data: { state, closedAt: new Date(), closedBy: currentActor()?.name ?? '' }
	});
}

export const getReport = (id: number) =>
	db().equipmentReport.findFirst({ where: { id, state: 'OPEN' } });
