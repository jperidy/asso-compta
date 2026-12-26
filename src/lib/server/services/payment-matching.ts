import { accounts, receiptAccount, transfer } from '#lib/domain/accounting';
import {
	bookedTwice,
	commissionKey,
	looksLikeCommission,
	matchCredits,
	type BankCredit,
	clusterReasons,
	type ClusterReason,
	type OpenPayment
} from '#lib/domain/payment-matching';
import type { JointNote } from '#lib/domain/joint-matching';
import { addDays } from '#lib/domain/dates';
import { toDecimalString } from '#lib/domain/money';
import type { ReceiptMethodCode } from '#lib/domain/sales-import';
import { db, type Tx } from '../db';
import { BusinessError } from '../errors';
import { recordActivity } from './activity';
import { assertReplaceable, bookGap, undoIn } from './bank';
import { post } from './ledger';

const matchable = ['CARD', 'CHEQUE', 'TRANSFER', 'HOLIDAY_VOUCHER'] as const;
/** What the sales counter takes that reaches the bank on its own; its cheques go through a deposit */
const counterMatchable = ['CARD', 'TRANSFER', 'HOLIDAY_VOUCHER'] as const;

const openCredit = {
	amountCents: { gt: 0 },
	ignored: false,
	posted: false,
	matches: { none: {} },
	account: { accountCode: '512' }
} as const;

async function load(tx: Tx, oldestFirst = false) {
	const [lines, imported, ticketed] = await Promise.all([
		tx.bankTransaction.findMany({ where: openCredit, orderBy: { date: 'asc' } }),
		tx.salesPayment.findMany({
			where: { transactionId: null, method: { in: [...matchable] } },
			include: { document: { select: { externalRef: true, contact: { select: { name: true } } } } },
			orderBy: { date: 'asc' }
		}),
		tx.invoicePayment.findMany({
			where: {
				method: { in: [...counterMatchable] },
				salesDocument: { counter: true, status: 'PAID', bankMatches: { none: {} } }
			},
			include: { salesDocument: { select: { number: true, contact: { select: { name: true } } } } },
			orderBy: { date: 'asc' }
		})
	]);
	// A payment taken at the counter carries the negative of its number, so that both kinds share one list
	const payments = [
		...imported,
		...ticketed.map((payment) => ({
			id: -payment.id,
			date: payment.date,
			method: payment.method,
			amountCents: payment.amountCents,
			invoiceRef: payment.salesDocument?.number ?? '',
			methodDetail: '',
			document: { externalRef: null, contact: { name: payment.salesDocument?.contact.name ?? '' } }
		}))
	];
	const credits: BankCredit[] = lines.map(({ id, date, amountCents, label }) => ({
		id,
		date,
		amountCents,
		label
	}));
	const open: OpenPayment[] = payments.map((payment) => ({
		id: payment.id,
		date: payment.date,
		amountCents: payment.amountCents,
		method: payment.method as ReceiptMethodCode,
		invoiceRef: payment.invoiceRef,
		channel: payment.methodDetail
	}));
	return { lines, payments, credits, open, matching: matchCredits(credits, open, oldestFirst) };
}

/** Bank credits that settle imported payments, alone or together: a rule must not book them as income again */
export async function settlingCreditIds() {
	const { matching } = await db().$transaction(load);
	return new Set([
		...matching.auto.map((item) => item.creditId),
		...matching.ambiguous.map((item) => item.creditId),
		...matching.nearMisses.map((item) => item.creditId),
		...matching.clusters.flatMap((item) => item.creditIds)
	]);
}

export async function proposals() {
	const { lines, payments, matching } = await db().$transaction((tx) => load(tx));
	const { matching: byAge } = await db().$transaction((tx) => load(tx, true));
	const byLine = new Map(lines.map((item) => [item.id, item]));
	const commissions = await db().$transaction(async (tx) => {
		const found = new Map<number, boolean | null>();
		for (const item of byAge.nearMisses) {
			found.set(item.creditId, await commissionApart(tx, byLine.get(item.creditId)!));
		}
		return found;
	});
	const line = new Map(lines.map((item) => [item.id, item]));
	const payment = new Map(payments.map((item) => [item.id, item]));
	const describe = (ids: number[]) =>
		ids.map((id) => {
			const item = payment.get(id)!;
			return {
				id,
				date: item.date,
				amountCents: item.amountCents,
				method: item.method,
				invoiceRef: item.invoiceRef,
				customer: item.document?.contact.name ?? ''
			};
		});
	// What reading every proposal together says, with the remittances it names
	const joint = (note: JointNote | undefined) =>
		note && {
			together: note.together.map((id) => line.get(id)!),
			rivals: note.rivals.map((id) => line.get(id)!)
		};
	const planned = (items: typeof matching.auto, byAge: boolean) =>
		items.map((item) => ({
			line: line.get(item.creditId)!,
			payments: describe(item.paymentIds),
			commissionCents: item.commissionCents,
			byAge
		}));
	const single = new Set(matching.auto.map((item) => item.creditId));
	return {
		/** Everything the automatic matching would link, to be read before it is validated */
		planned: [
			...planned(matching.auto, false),
			...planned(
				byAge.auto.filter((item) => !single.has(item.creditId)),
				true
			)
		].sort((a, b) => a.line.date.localeCompare(b.line.date)),
		autoCount: matching.auto.length,
		byAgeCount: byAge.auto.length - matching.auto.length,
		ambiguous: matching.ambiguous.map((item) => ({
			line: line.get(item.creditId)!,
			reason: item.reason,
			options: item.options.map(describe),
			joint: joint(item.joint)
		})),
		unmatched: matching.unmatched.map((id) => line.get(id)!),
		// Groups are read on what the automatic matching leaves: until it has run they would change
		clusters: byAge.auto.length
			? []
			: byAge.clusters.map((item) => ({
					lines: item.creditIds.map((id) => line.get(id)!),
					payments: describe(item.paymentIds),
					split: item.split,
					late: item.late,
					joint: joint(item.joint)
				})),
		// Read, like the groups, on what the automatic matching leaves
		nearMisses: byAge.auto.length
			? []
			: byAge.nearMisses.map((item) => ({
					line: line.get(item.creditId)!,
					/** False when the bank debited no commission apart: the gap may then be the commission */
					commissionApart: commissions.get(item.creditId) ?? null,
					late: item.late,
					joint: joint(item.joint),
					options: item.options.map((option) => ({
						payments: describe(option.paymentIds),
						gapCents: option.gapCents
					}))
				})),
		unlinkedPayments: payments.length
	};
}

/**
 * Whether the bank debited the commission of a card remittance apart, as gross remittances are: null when the
 * statements carry no commission line at all (another bank, or commissions billed monthly), so nothing can be said
 */
/** The commission follows its remittance by a day, or by a weekend and a public holiday */
const commissionDays = 4;

async function commissionApart(tx: Tx, line: { date: string; label: string }) {
	const key = commissionKey(line.label);
	if (!key) return null;
	const where = { amountCents: { lt: 0 }, label: { startsWith: 'COM CB' } };
	if (!(await tx.bankTransaction.count({ where }))) return null;
	const found = await tx.bankTransaction.count({
		where: {
			...where,
			label: { startsWith: `COM CB ${key}` },
			date: { gte: line.date, lte: addDays(line.date, commissionDays) }
		}
	});
	return found > 0;
}

const euros = (cents: number) => toDecimalString(cents).replace('.', ',') + ' €';

const sameIds = (a: number[], b: number[]) =>
	a.length === b.length &&
	[...a].sort((x, y) => x - y).every((id, index) => id === [...b].sort((x, y) => x - y)[index]);

/**
 * Links remittances that only add up together to the payments they share: the payments go to the first one,
 * the others point to it, so that undoing any of them undoes the group
 */
export const linkCluster = (
	transactionIds: number[],
	paymentIds: number[],
	reason: ClusterReason,
	note = ''
) =>
	db().$transaction(
		async (tx) => {
			const { matching, lines, payments } = await load(tx, true);
			if (matching.auto.length) {
				throw new BusinessError('Lancez d’abord le rapprochement automatique.');
			}
			const cluster = matching.clusters.find(
				(item) => sameIds(item.creditIds, transactionIds) && sameIds(item.paymentIds, paymentIds)
			);
			if (!cluster)
				throw new BusinessError('Ce regroupement n’est plus proposé : rechargez la page.');
			if (reason === 'OTHER' && !note.trim()) {
				throw new BusinessError('Précisez la raison du regroupement.');
			}
			const byId = new Map(lines.map((item) => [item.id, item]));
			const [first, ...others] = cluster.creditIds;
			await link(tx, first!, cluster.paymentIds, 'GROUP');
			for (const id of others) {
				await tx.bankMatch.create({ data: { transactionId: id, groupedWithId: first! } });
			}
			const amount = new Map(payments.map((item) => [item.id, item.amountCents]));
			const describe = euros;
			await recordActivity(tx, {
				action: 'BANK_GROUP',
				entityType: 'BANK',
				entityId: first!,
				detail: [
					`Remises ${cluster.creditIds
						.map((id) => `${byId.get(id)!.date} ${describe(byId.get(id)!.amountCents)}`)
						.join(' + ')}`,
					`paiements ${cluster.paymentIds.map((id) => describe(amount.get(id)!)).join(' + ')}`,
					`${describe(amount.get(cluster.split.paymentId)!)} réparti en ${describe(cluster.split.firstCents)} et ${describe(cluster.split.secondCents)}`,
					clusterReasons[reason] + (note.trim() ? ` : ${note.trim()}` : '')
				].join(' ; ')
			});
		},
		{ timeout: 60000 }
	);

/**
 * Links a remittance to payments that miss its amount by a little, and books the difference apart
 * (658 or 758), so that account 512 stays equal to the statement
 */
export const linkNearMiss = (transactionId: number, paymentIds: number[], note: string) =>
	db().$transaction(
		async (tx) => {
			const { matching, lines } = await load(tx, true);
			if (matching.auto.length) {
				throw new BusinessError('Lancez d’abord le rapprochement automatique.');
			}
			const option = matching.nearMisses
				.find((item) => item.creditId === transactionId)
				?.options.find((item) => sameIds(item.paymentIds, paymentIds));
			if (!option || !option.gapCents)
				throw new BusinessError('Ce rapprochement n’est plus proposé : rechargez la page.');
			if (!note.trim()) throw new BusinessError('Indiquez d’où vient l’écart.');
			const line = lines.find((item) => item.id === transactionId)!;
			if (
				(await commissionApart(tx, line)) === false &&
				looksLikeCommission(option.gapCents, line.amountCents)
			) {
				throw new BusinessError(
					'Aucune commission n’est débitée à part pour cette remise : l’écart ressemble à la commission de la banque, à passer en frais bancaires (627) et non en écart de règlement.'
				);
			}
			await link(tx, transactionId, paymentIds, 'GAP');
			// Imported history books nothing: its gap is already in the books it came from
			if (!line.archived) await bookGap(tx, line, option.gapCents);
			await recordActivity(tx, {
				action: 'BANK_GAP',
				entityType: 'BANK',
				entityId: transactionId,
				detail: `Remise ${euros(line.amountCents)}, paiements ${euros(line.amountCents - option.gapCents)} : ${option.gapCents > 0 ? `la banque a reçu ${euros(option.gapCents)} de plus` : `il manque ${euros(-option.gapCents)} en banque`}${line.archived ? ', historique importé : rien comptabilisé' : option.gapCents > 0 ? ', passés en 758' : ', passés en 658'} ; ${note.trim()}`
			});
		},
		{ timeout: 60000 }
	);

async function link(
	tx: Tx,
	transactionId: number,
	paymentIds: number[],
	source: 'AUTO' | 'MANUAL' | 'GROUP' | 'GAP',
	commissionCents = 0
) {
	const imported = paymentIds.filter((id) => id > 0);
	const ticketed = paymentIds.filter((id) => id < 0).map((id) => -id);
	if (imported.length) {
		await tx.bankMatch.create({ data: { transactionId } });
		await tx.salesPayment.updateMany({
			where: { id: { in: imported } },
			data: { transactionId, linkSource: source }
		});
	}
	// Till payments were booked on the bank account when taken: the link only says the bank has received them
	for (const payment of await tx.invoicePayment.findMany({ where: { id: { in: ticketed } } })) {
		await tx.bankMatch.create({
			data: {
				transactionId,
				salesDocumentId: payment.salesDocumentId,
				amountCents: payment.amountCents
			}
		});
	}
	await payInHeld(tx, transactionId, imported, ticketed);
	if (commissionCents > 0) await bookCommission(tx, transactionId, commissionCents);
}

/** The issuer keeps a commission: the payments were booked at face value, the bank received less */
async function bookCommission(tx: Tx, transactionId: number, commissionCents: number) {
	const line = await tx.bankTransaction.findUniqueOrThrow({ where: { id: transactionId } });
	await post(
		tx,
		{
			journal: 'BQ',
			date: line.date,
			label: `Commission sur chèques-vacances : ${line.label}`,
			pieceRef: `BQ-${String(line.id).padStart(5, '0')}`,
			pieceDate: line.date,
			lines: transfer(
				{ accountCode: accounts.voucherCommission },
				{ accountCode: accounts.bank },
				commissionCents
			)
		},
		{ type: 'BANK', id: transactionId }
	);
	await tx.bankTransaction.update({ where: { id: transactionId }, data: { posted: true } });
}

/**
 * Cheques kept in hand leave 5112, holiday vouchers waiting for the ANCV leave 5118, for the bank the day the
 * line that brings them shows on the statement. A till voucher waits only if its own entry put it there.
 */
async function payInHeld(tx: Tx, transactionId: number, imported: number[], ticketed: number[]) {
	const [held, till] = await Promise.all([
		tx.salesPayment.findMany({ where: { id: { in: imported }, inHand: true } }),
		tx.invoicePayment.findMany({
			where: { id: { in: ticketed }, method: 'HOLIDAY_VOUCHER', matchId: null }
		})
	]);
	const waitingEntries = new Set(
		(
			await tx.journalLine.findMany({
				where: {
					entryId: { in: till.flatMap((payment) => (payment.entryId ? [payment.entryId] : [])) },
					accountCode: accounts.vouchersToRefund,
					debitCents: { gt: 0 }
				},
				select: { entryId: true }
			})
		).map((line) => line.entryId)
	);
	const waiting = [
		...held.map((payment) => ({
			accountCode: receiptAccount(payment.method),
			amountCents: payment.amountCents
		})),
		...till
			.filter((payment) => payment.entryId !== null && waitingEntries.has(payment.entryId))
			.map((payment) => ({
				accountCode: accounts.vouchersToRefund,
				amountCents: payment.amountCents
			}))
	];
	const line = await tx.bankTransaction.findUniqueOrThrow({ where: { id: transactionId } });
	for (const accountCode of [accounts.chequesInHand, accounts.vouchersToRefund]) {
		const total = waiting
			.filter((payment) => payment.accountCode === accountCode)
			.reduce((sum, payment) => sum + payment.amountCents, 0);
		if (!total) continue;
		const what =
			accountCode === accounts.chequesInHand
				? 'Remise de chèques'
				: 'Remboursement de chèques-vacances';
		await post(
			tx,
			{
				journal: 'BQ',
				date: line.date,
				label: `${what} : ${line.label}`,
				pieceRef: `BQ-${String(line.id).padStart(5, '0')}`,
				pieceDate: line.date,
				lines: transfer({ accountCode: accounts.bank }, { accountCode }, total)
			},
			{ type: 'BANK', id: transactionId }
		);
		await tx.bankTransaction.update({ where: { id: transactionId }, data: { posted: true } });
	}
}

export const linkAutomatically = (oldestFirst = true) =>
	db().$transaction(
		async (tx) => {
			const { matching } = await load(tx, oldestFirst);
			for (const item of matching.auto) {
				await link(tx, item.creditId, item.paymentIds, 'AUTO', item.commissionCents);
			}
			return matching.auto.length;
		},
		{ timeout: 60000 }
	);

export const linkChosen = (transactionId: number, paymentIds: number[]) =>
	db().$transaction(async (tx) => {
		const line = await tx.bankTransaction.findFirst({
			where: { id: transactionId, ...openCredit }
		});
		if (!line) throw new BusinessError('Cette opération est déjà traitée.');
		const { payments } = await load(tx);
		const wanted = payments.filter((payment) => paymentIds.includes(payment.id));
		if (!wanted.length || wanted.length !== new Set(paymentIds).size) {
			throw new BusinessError('Ces paiements ne sont plus disponibles.');
		}
		if (wanted.reduce((sum, payment) => sum + payment.amountCents, 0) !== line.amountCents) {
			throw new BusinessError(
				'Le total des paiements ne correspond pas au montant de l’opération.'
			);
		}
		await link(tx, transactionId, paymentIds, 'MANUAL');
	});

const bookedCredit = {
	NOT: { amountCents: 0 },
	OR: [{ posted: true }, { ignored: true }],
	matches: { none: {} },
	payments: { none: {} },
	account: { accountCode: '512' }
};

/** Transfers booked or ignored on the statement while the sales tool records the same payment */
export async function bookedTwiceList(tx?: Tx) {
	const client = tx ?? db();
	const [lines, payments] = await Promise.all([
		client.bankTransaction.findMany({ where: bookedCredit, orderBy: { date: 'asc' } }),
		client.salesPayment.findMany({
			where: { transactionId: null, method: 'TRANSFER', NOT: { amountCents: 0 } },
			include: { document: { select: { contact: { select: { name: true } } } } }
		})
	]);
	return bookedTwice(
		lines.map(({ id, date, amountCents, label, reference, posted }) => ({
			id,
			date,
			amountCents,
			label,
			reference,
			posted
		})),
		payments.map((payment) => ({
			id: payment.id,
			date: payment.date,
			amountCents: payment.amountCents,
			method: payment.method as ReceiptMethodCode,
			invoiceRef: payment.invoiceRef,
			customer: payment.document?.contact.name ?? ''
		}))
	);
}

/** Cancels the entry made from the statement if any (reversed, never deleted), then links the payment, which already booked the cash */
export const replaceBookedByLink = (transactionId: number, paymentId: number) =>
	db().$transaction(async (tx) => {
		const pair = (await bookedTwiceList(tx)).find(
			(item) => item.credit.id === transactionId && item.payment.id === paymentId
		);
		if (!pair) throw new BusinessError('Ce rapprochement n’est plus proposé.');
		// A transfer between own accounts or a loan movement keeps its booking, as when an invoice replaces it
		await assertReplaceable(tx, transactionId);
		await undoIn(tx, transactionId);
		await link(tx, transactionId, [paymentId], 'MANUAL');
	});

const vouchersOnBank = {
	method: 'HOLIDAY_VOUCHER',
	transactionId: null,
	inHand: false,
	NOT: { amountCents: 0 }
} as const;

/**
 * Imported holiday vouchers booked on 512 before the waiting account existed, the ANCV not having paid them
 * yet. Only those of a year still open can move.
 */
async function vouchersStillOnBank(client?: Tx) {
	const tx = client ?? db();
	const [payments, organization, closed] = await Promise.all([
		tx.salesPayment.findMany({
			where: { ...vouchersOnBank, documentId: { not: null } },
			include: { document: { include: { contact: true } } },
			orderBy: [{ date: 'asc' }, { id: 'asc' }]
		}),
		tx.organization.findUniqueOrThrow({ where: { id: 1 }, select: { lockedUntil: true } }),
		tx.fiscalYear.findMany({ where: { closed: true }, select: { startDate: true, endDate: true } })
	]);
	return payments.filter(
		(payment) =>
			!(organization.lockedUntil && payment.date <= organization.lockedUntil) &&
			!closed.some((year) => year.startDate <= payment.date && payment.date <= year.endDate)
	);
}

export const vouchersToHold = async () =>
	(await vouchersStillOnBank()).map((payment) => ({
		id: payment.id,
		date: payment.date,
		amountCents: payment.amountCents,
		customer: payment.document?.contact.name ?? '',
		invoiceRef: payment.invoiceRef
	}));

/**
 * Moves the ones ticked from 512 to 5118, at their own date, until the ANCV transfer that refunds them is
 * linked. Only the person knows which ones a transfer booked by hand has already refunded.
 */
export const holdVouchers = (paymentIds: number[]) =>
	db().$transaction(async (tx) => {
		const wanted = new Set(paymentIds);
		if (!wanted.size) throw new BusinessError('Cochez au moins un chèque-vacances.');
		const payments = (await vouchersStillOnBank(tx)).filter((payment) => wanted.has(payment.id));
		if (payments.length !== wanted.size) {
			throw new BusinessError('Un de ces chèques-vacances n’est plus compté en banque.');
		}
		for (const payment of payments) {
			const document = payment.document!;
			await post(
				tx,
				{
					journal: 'BQ',
					date: payment.date,
					label: `Chèques-vacances en attente de l’ANCV : ${document.contact.name} - ${document.externalRef}`,
					pieceRef: payment.invoiceRef || document.externalRef!,
					pieceDate: document.issueDate,
					lines: transfer(
						{ accountCode: accounts.vouchersToRefund },
						{ accountCode: accounts.bank },
						payment.amountCents
					)
				},
				{ type: 'SALE', id: document.id }
			);
			await tx.salesPayment.update({ where: { id: payment.id }, data: { inHand: true } });
		}
		if (payments.length) {
			await recordActivity(tx, {
				action: 'UPDATE',
				entityType: 'SALE',
				entityId: payments[0]!.documentId!,
				detail: `${payments.length} chèques-vacances passés du 512 au 5118 en attente de l’ANCV`
			});
		}
		return {
			count: payments.length,
			totalCents: payments.reduce((sum, payment) => sum + payment.amountCents, 0)
		};
	});
