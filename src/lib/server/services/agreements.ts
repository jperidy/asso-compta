import { addDays, isIsoDate } from '#lib/domain/dates';
import { funderOf } from '#lib/domain/funders';
import { db, type Tx } from '../db';
import { BusinessError } from '../errors';
import type { AgreementKind } from '../generated/prisma/client';

export interface AgreementInput {
	reference: string;
	title: string;
	kind: AgreementKind;
	incoming: boolean;
	contactId: number | null;
	funderId?: number | null;
	signedDate: string;
	startDate: string;
	endDate: string;
	reportDueDate: string;
	amountCents: number;
	inKindCents?: number;
	notes: string;
}

function validate(input: AgreementInput) {
	if (!input.title.trim()) throw new BusinessError('Donnez un titre à la convention.');
	if (input.amountCents < 0 || (input.inKindCents ?? 0) < 0) {
		throw new BusinessError('Un montant ne peut pas être négatif.');
	}
	for (const date of [input.signedDate, input.startDate, input.endDate, input.reportDueDate]) {
		if (date && !isIsoDate(date)) throw new BusinessError('Date invalide.');
	}
	if (input.startDate && input.endDate && input.endDate < input.startDate) {
		throw new BusinessError('La fin ne peut pas précéder le début de la convention.');
	}
}

export const listAgreements = () =>
	db().agreement.findMany({
		include: {
			contact: true,
			funder: true,
			instalments: true,
			transactions: { select: { amountCents: true } }
		},
		orderBy: [{ startDate: 'desc' }, { id: 'desc' }]
	});

export const getAgreement = (id: number) =>
	db().agreement.findUnique({
		where: { id },
		include: {
			contact: true,
			funder: true,
			instalments: { orderBy: [{ dueDate: 'asc' }, { id: 'asc' }] },
			attachments: true,
			transactions: { include: { account: true }, orderBy: [{ date: 'asc' }, { id: 'asc' }] }
		}
	});

export async function createAgreement(input: AgreementInput) {
	validate(input);
	return db().agreement.create({ data: input });
}

export async function updateAgreement(id: number, input: AgreementInput) {
	validate(input);
	const linked = await db().bankTransaction.count({ where: { agreementId: id } });
	const before = await db().agreement.findUniqueOrThrow({ where: { id } });
	if (linked && before.incoming !== input.incoming) {
		throw new BusinessError(
			'Des opérations bancaires sont rattachées : le sens de l’argent ne peut plus changer.'
		);
	}
	return db().agreement.update({ where: { id }, data: input });
}

/** Free bank lines whose wording names the agreement's funder, within its period, are tied to it */
export async function attachRecognised(id: number) {
	const agreement = await db().agreement.findUniqueOrThrow({
		where: { id },
		include: { funder: true }
	});
	if (agreement.cancelledAt) throw new BusinessError('Cette convention est résiliée.');
	if (!agreement.funder) throw new BusinessError('Choisissez d’abord un financeur.');
	const from = agreement.startDate ? addDays(agreement.startDate, -30) : '';
	const until = agreement.endDate ? addDays(agreement.endDate, 60) : '9999-12-31';
	const lines = (await freeLines(agreement.incoming)).filter(
		(line) => funderOf(line.label, [agreement.funder!]) && line.date >= from && line.date <= until
	);
	if (lines.length) {
		await db().bankTransaction.updateMany({
			where: { id: { in: lines.map((l) => l.id) } },
			data: { agreementId: id }
		});
	}
	return lines.length;
}

export const setCancelled = (id: number, cancelled: boolean) =>
	db().agreement.update({ where: { id }, data: { cancelledAt: cancelled ? new Date() : null } });

export async function settleAgreement(id: number, settledDate: string, reportSentDate: string) {
	if (!isIsoDate(settledDate)) throw new BusinessError('Indiquez la date de solde.');
	if (reportSentDate && !isIsoDate(reportSentDate)) throw new BusinessError('Date invalide.');
	const agreement = await db().agreement.findUniqueOrThrow({ where: { id } });
	if (agreement.cancelledAt) throw new BusinessError('Cette convention est résiliée.');
	return db().agreement.update({ where: { id }, data: { settledDate, reportSentDate } });
}

export const unsettleAgreement = (id: number) =>
	db().agreement.update({ where: { id }, data: { settledDate: '' } });

/** Only an agreement with nothing attached can go: otherwise it is cancelled, and its history kept */
export async function deleteAgreement(id: number) {
	const agreement = await db().agreement.findUniqueOrThrow({
		where: { id },
		include: { _count: { select: { attachments: true, transactions: true } } }
	});
	if (agreement._count.attachments || agreement._count.transactions) {
		throw new BusinessError(
			'Cette convention a des documents ou des opérations bancaires : résiliez-la plutôt que de la supprimer.'
		);
	}
	await db().agreement.delete({ where: { id } });
}

export async function addInstalment(
	agreementId: number,
	input: { dueDate: string; amountCents: number; label: string }
) {
	if (!isIsoDate(input.dueDate)) throw new BusinessError('Date invalide.');
	if (input.amountCents <= 0) throw new BusinessError('Le montant doit être positif.');
	return db().agreementInstalment.create({ data: { agreementId, ...input } });
}

export const removeInstalment = (agreementId: number, id: number) =>
	db().agreementInstalment.deleteMany({ where: { id, agreementId } });

export const removeDocument = (agreementId: number, id: number) =>
	db().attachment.deleteMany({ where: { id, agreementId } });

async function lineFor(tx: Tx, agreementId: number, transactionId: number) {
	const [agreement, line] = await Promise.all([
		tx.agreement.findUniqueOrThrow({ where: { id: agreementId } }),
		tx.bankTransaction.findUniqueOrThrow({ where: { id: transactionId } })
	]);
	return { agreement, line };
}

/** Tells which agreement explains a bank line; nothing is posted, the booking stays as it is */
export const linkTransaction = (agreementId: number, transactionId: number) =>
	db().$transaction(async (tx) => {
		const { agreement, line } = await lineFor(tx, agreementId, transactionId);
		if (agreement.cancelledAt) throw new BusinessError('Cette convention est résiliée.');
		if (line.agreementId && line.agreementId !== agreementId) {
			throw new BusinessError('Cette opération est déjà rattachée à une autre convention.');
		}
		if (agreement.incoming !== line.amountCents > 0) {
			throw new BusinessError(
				agreement.incoming
					? 'Seule une opération qui crédite le compte se rattache à cette convention.'
					: 'Seule une opération qui débite le compte se rattache à cette convention.'
			);
		}
		await tx.bankTransaction.update({ where: { id: transactionId }, data: { agreementId } });
	});

export const unlinkTransaction = (transactionId: number) =>
	db().bankTransaction.update({ where: { id: transactionId }, data: { agreementId: null } });

/** Bank lines still free to be tied to an agreement, of the sign its money has */
export const freeLines = (incoming: boolean) =>
	db().bankTransaction.findMany({
		where: {
			agreementId: null,
			ignored: false,
			amountCents: incoming ? { gt: 0 } : { lt: 0 }
		},
		include: { account: true },
		orderBy: [{ date: 'desc' }, { id: 'desc' }],
		take: 300
	});

/** Agreements a bank line could be tied to */
export const openAgreements = () =>
	db().agreement.findMany({
		where: { cancelledAt: null },
		include: { contact: true },
		orderBy: [{ startDate: 'desc' }, { id: 'desc' }]
	});
