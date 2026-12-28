import { formatDate } from '#lib/domain/dates';
import {
	grantAccount,
	grantLines,
	grantReleasedAt,
	grantYearRelease,
	isWrittenOff,
	unlistedCents
} from '#lib/domain/grants';
import { splitByWeights } from '#lib/domain/inventory';
import { formatEuros } from '#lib/domain/money';
import { db, type Tx } from '../db';
import { BusinessError } from '../errors';
import { startMonth } from './inventory';
import { post, reverseSource } from './ledger';

const source = (yearId: number) => ({ type: 'GRANT_RELEASE', id: yearId });

const complete = {
	agreement: true,
	receipts: {
		include: { entry: { include: { lines: true, reversedBy: { select: { id: true } } } } },
		orderBy: { entryId: 'asc' }
	},
	assets: {
		include: {
			assetLine: { include: { shares: { include: { equipment: { select: { state: true } } } } } }
		},
		orderBy: { assetLineId: 'asc' }
	},
	releases: { include: { fiscalYear: true }, orderBy: { fiscalYear: { startDate: 'asc' } } }
} as const;

/** The grants received, whatever their object: 139 holds what was released from them */
const isGrantAccount = (code: string) => code.startsWith('13') && !code.startsWith(grantAccount);

const receivedCents = (lines: { accountCode: string; debitCents: number; creditCents: number }[]) =>
	lines
		.filter((line) => isGrantAccount(line.accountCode))
		.reduce((sum, line) => sum + line.creditCents - line.debitCents, 0);

const load = async (where: { id?: number } = {}) =>
	(
		await db().investmentGrant.findMany({
			where,
			include: complete,
			orderBy: [{ startDate: 'asc' }, { id: 'asc' }]
		})
	).map(({ receipts, assets, ...grant }) => {
		const parts = assets.map(({ assetLine, amountCents }) => ({
			amountCents,
			asset: assetLine,
			disposed:
				assetLine.shares.length > 0 &&
				assetLine.shares.every((share) => share.equipment.state === 'DISPOSED')
		}));
		return {
			...grant,
			assets: parts,
			allocatedCents: parts.reduce((sum, part) => sum + part.amountCents, 0),
			// An entry reversed since then no longer holds the money
			receipts: receipts
				.filter((receipt) => !receipt.entry.reversedBy)
				.map(({ entry }) => ({
					id: entry.id,
					date: entry.date,
					label: entry.label,
					transactionId: entry.sourceType === 'BANK' ? entry.sourceId : null,
					amountCents: receivedCents(entry.lines)
				}))
		};
	});

export type Grant = Awaited<ReturnType<typeof load>>[number];

export const listGrants = () => load();

export const getGrant = async (id: number) => (await load({ id }))[0] ?? null;

/** What remains to be settled on a grant before its release can be trusted */
export function grantWarnings(grant: Grant) {
	const warnings: string[] = [];
	const ownDates = !!grant.startDate && grant.years > 0;
	const unworn = grant.assets.filter((part) => !isWrittenOff(part));
	const left = grant.amountCents - grant.allocatedCents;
	if (!grant.assets.length && !ownDates) {
		warnings.push('En attente du matériel : rien n’est repris tant qu’il n’est pas indiqué.');
	}
	if (unworn.length && !ownDates) {
		warnings.push(
			`Sans date ou sans durée d’amortissement : ${unworn.map((part) => part.asset.label).join(', ')}. Complétez le bien ; s’il ne s’use pas (terrain, par exemple), indiquez une durée sur la subvention, 10 ans à défaut d’engagement.`
		);
	}
	if (grant.assets.length && left > 0) {
		warnings.push(
			`${formatEuros(left)} ne sont rattachés à aucun matériel et ne sont pas repris : il manque un bien, ou le trop-perçu est à voir avec le financeur.`
		);
	}
	for (const { asset, disposed } of grant.assets) {
		if (disposed) {
			warnings.push(
				`${asset.label} est sorti du parc : le reste de la subvention est en principe repris à la sortie. L’application continue au rythme prévu ; voyez l’écriture avec le cabinet.`
			);
		} else if (!asset.accountCode) {
			warnings.push(
				`${asset.label} n’a pas de compte d’immobilisation : il n’est pas amorti, alors que la subvention est reprise.`
			);
		}
	}
	if (!grant.agreementId) {
		warnings.push(
			'Aucune convention rattachée : gardez la décision du financeur, elle seule prouve que l’aide finance du matériel.'
		);
	}
	return warnings;
}

export interface GrantInput {
	label: string;
	amountCents: number;
	startDate: string;
	years: number;
	releasedBeforeCents?: number;
	releasedUntil?: string;
	notes?: string;
	agreementId?: number | null;
}

function check(input: GrantInput) {
	if (input.amountCents <= 0) throw new BusinessError('Le montant doit être positif.');
	if (input.years < 0 || input.years > 50) {
		throw new BusinessError('Indiquez une durée de 1 à 50 ans.', 'years');
	}
	if (!!input.startDate !== input.years > 0) {
		throw new BusinessError(
			'Indiquez le début et la durée, ou aucun des deux si le matériel n’est pas encore connu.'
		);
	}
	const before = input.releasedBeforeCents ?? 0;
	if (before < 0 || before > input.amountCents) {
		throw new BusinessError(
			'Le montant déjà repris doit être compris entre 0 et le montant de la subvention.',
			'releasedBeforeCents'
		);
	}
	if (before > 0 && !input.releasedUntil) {
		throw new BusinessError(
			'Indiquez la fin du dernier exercice où la subvention a été reprise.',
			'releasedUntil'
		);
	}
}

export async function addGrant(input: GrantInput, entryId?: number | null) {
	check(input);
	return db().$transaction(async (tx) => {
		const grant = await tx.investmentGrant.create({ data: input });
		if (entryId) await linkIn(tx, grant.id, entryId);
		return grant;
	});
}

/** What was booked in a year still open would no longer match the grant: that release goes first */
async function refuseIfBooked(tx: Tx, grantId: number) {
	const booked = await tx.grantRelease.findFirst({
		where: { grantId, fiscalYear: { closed: false } },
		include: { fiscalYear: true }
	});
	if (booked) {
		throw new BusinessError(
			`La reprise de ${booked.fiscalYear.label} compte cette subvention : annulez-la d’abord, puis refaites-la.`
		);
	}
}

export async function updateGrant(id: number, input: GrantInput) {
	check(input);
	return db().$transaction(async (tx) => {
		const before = await tx.investmentGrant.findUniqueOrThrow({
			where: { id },
			include: { assets: true }
		});
		const figures = [
			'amountCents',
			'startDate',
			'years',
			'releasedBeforeCents',
			'releasedUntil'
		] as const;
		if (figures.some((name) => input[name] !== undefined && input[name] !== before[name])) {
			await refuseIfBooked(tx, id);
		}
		const allocated = before.assets.reduce((sum, part) => sum + part.amountCents, 0);
		if (allocated > input.amountCents) {
			throw new BusinessError(
				`${formatEuros(allocated)} sont déjà rattachés au matériel : corrigez d’abord cette répartition.`,
				'amountCents'
			);
		}
		return tx.investmentGrant.update({ where: { id }, data: input });
	});
}

export const deleteGrant = (id: number) =>
	db().$transaction(async (tx) => {
		const booked = await tx.grantRelease.findFirst({
			where: { grantId: id },
			include: { fiscalYear: true }
		});
		if (booked) {
			throw new BusinessError(
				`La reprise de ${booked.fiscalYear.label} compte cette subvention : ${booked.fiscalYear.closed ? 'elle ne peut plus être supprimée.' : 'annulez-la d’abord.'}`
			);
		}
		await tx.investmentGrant.delete({ where: { id } });
	});

const bookings = {
	reversesId: null,
	reversedBy: null,
	sourceType: { notIn: ['OPENING', 'CARRYFORWARD', 'GRANT_RELEASE'] },
	lines: {
		some: {
			accountCode: { startsWith: '13', not: { startsWith: grantAccount } },
			creditCents: { gt: 0 }
		}
	}
};

/** Entries which book a grant to account 131 and which no grant explains yet */
export const freeBookings = async () =>
	(
		await db().journalEntry.findMany({
			where: { ...bookings, grantReceipt: null },
			include: { lines: true },
			orderBy: [{ date: 'desc' }, { id: 'desc' }]
		})
	).map((entry) => ({
		id: entry.id,
		date: entry.date,
		label: entry.label,
		amountCents: receivedCents(entry.lines)
	}));

async function linkIn(tx: Tx, grantId: number, entryId: number) {
	const entry = await tx.journalEntry.findFirst({
		where: { ...bookings, id: entryId },
		include: { grantReceipt: true }
	});
	if (!entry) {
		throw new BusinessError(
			'Cette écriture n’enregistre pas de subvention d’investissement (compte 131).'
		);
	}
	if (entry.grantReceipt && entry.grantReceipt.grantId !== grantId) {
		throw new BusinessError('Ce versement est déjà rattaché à une autre subvention.');
	}
	await tx.grantReceipt.upsert({
		where: { entryId },
		create: { entryId, grantId },
		update: {}
	});
}

export const linkBooking = (grantId: number, entryId: number) =>
	db().$transaction((tx) => linkIn(tx, grantId, entryId));

export const unlinkBooking = (grantId: number, entryId: number) =>
	db().grantReceipt.deleteMany({ where: { grantId, entryId } });

/** The entry of a bank operation booked as an investment grant, and the grant it pays */
export const bookingOfTransaction = (transactionId: number) =>
	db().journalEntry.findFirst({
		where: { ...bookings, sourceType: 'BANK', sourceId: transactionId },
		select: { id: true, grantReceipt: { select: { grant: { select: { id: true, label: true } } } } }
	});

/** Assets of the inventory, with what other grants already pay of them */
export async function fundableAssets(grantId: number) {
	const lines = await db().assetLine.findMany({
		include: { grants: true },
		orderBy: [{ date: 'desc' }, { id: 'desc' }]
	});
	return lines.map(({ grants, ...line }) => ({
		...line,
		roomCents:
			line.amountCents -
			grants
				.filter((part) => part.grantId !== grantId)
				.reduce((sum, part) => sum + part.amountCents, 0),
		partCents: grants.find((part) => part.grantId === grantId)?.amountCents ?? null
	}));
}

/** An amount left empty takes its share of the rest of the grant, in proportion to the values */
export async function setGrantAssets(
	grantId: number,
	chosen: { assetLineId: number; amountCents: number | null }[]
) {
	const lines = new Map((await fundableAssets(grantId)).map((line) => [line.id, line]));
	return db().$transaction(async (tx) => {
		const grant = await tx.investmentGrant.findUniqueOrThrow({ where: { id: grantId } });
		await refuseIfBooked(tx, grantId);
		const rows = chosen.map((part) => {
			const line = lines.get(part.assetLineId);
			if (!line) throw new BusinessError('Ce bien n’existe plus.');
			if (part.amountCents !== null && part.amountCents <= 0) {
				throw new BusinessError(`Le montant pour « ${line.label} » doit être positif.`);
			}
			return { ...part, line };
		});
		const typed = rows.reduce((sum, row) => sum + (row.amountCents ?? 0), 0);
		if (typed > grant.amountCents) {
			throw new BusinessError(
				`Les montants dépassent la subvention de ${formatEuros(typed - grant.amountCents)}.`
			);
		}
		const open = rows.filter((row) => row.amountCents === null);
		const rooms = open.map((row) => Math.max(0, row.line.roomCents));
		const room = rooms.reduce((sum, cents) => sum + cents, 0);
		const shares = open.length
			? splitByWeights(Math.min(room, grant.amountCents - typed), rooms)
			: [];
		const data = rows.map((row) => {
			const amountCents = row.amountCents ?? shares[open.indexOf(row)]!;
			if (amountCents > row.line.roomCents) {
				throw new BusinessError(
					`« ${row.line.label} » : il ne reste que ${formatEuros(Math.max(0, row.line.roomCents))} à financer.`
				);
			}
			if (amountCents <= 0) {
				throw new BusinessError(`« ${row.line.label} » : il ne reste rien à financer.`);
			}
			return { grantId, assetLineId: row.assetLineId, amountCents };
		});
		await tx.grantAsset.deleteMany({ where: { grantId } });
		if (data.length) await tx.grantAsset.createMany({ data });
	});
}

async function postedYears() {
	const entries = await db().journalEntry.findMany({
		where: { sourceType: 'GRANT_RELEASE', reversesId: null, reversedBy: null },
		select: { sourceId: true }
	});
	return db().fiscalYear.findMany({
		where: { id: { in: entries.map((entry) => entry.sourceId) } },
		include: { grantReleases: true },
		orderBy: { startDate: 'asc' }
	});
}

/** Years whose entries make up the balances of this one: back to the last opening or carry-forward */
async function balanceYears(year: { id: number; startDate: string }) {
	const [years, openings] = await Promise.all([
		db().fiscalYear.findMany({
			where: { startDate: { lte: year.startDate } },
			orderBy: { startDate: 'desc' }
		}),
		db().journalEntry.findMany({
			where: {
				sourceType: { in: ['OPENING', 'CARRYFORWARD'] },
				reversesId: null,
				reversedBy: null
			},
			select: { fiscalYearId: true }
		})
	]);
	const opened = new Set(openings.map((entry) => entry.fiscalYearId));
	const start = years.findIndex((each) => opened.has(each.id));
	return (start < 0 ? years : years.slice(0, start + 1)).map((each) => each.id);
}

export async function proposeRelease(yearId: number) {
	const year = await db().fiscalYear.findUniqueOrThrow({ where: { id: yearId } });
	const [grants, years, month, sums] = await Promise.all([
		listGrants(),
		postedYears(),
		startMonth(),
		db().journalLine.groupBy({
			by: ['accountCode'],
			where: {
				accountCode: { startsWith: '13' },
				entry: { fiscalYearId: { in: await balanceYears(year) } }
			},
			_sum: { debitCents: true, creditCents: true }
		})
	]);
	const current = years.find((other) => other.id === yearId);
	const rows = grants.map((grant) => {
		const earlier = grant.releases
			.filter((release) => release.fiscalYear.endDate < year.startDate)
			.reduce((sum, release) => sum + release.amountCents, 0);
		const booked = grant.releases.find((release) => release.fiscalYearId === yearId);
		const dueCents = grantYearRelease(grant, year, earlier, month);
		const releaseCents = current?.grantReleases.length ? (booked?.amountCents ?? 0) : dueCents;
		const beforeCents = grant.releasedBeforeCents + earlier;
		return {
			...grant,
			dueCents,
			releaseCents,
			beforeCents,
			leftCents: grant.amountCents - beforeCents - releaseCents,
			finished: beforeCents >= grant.amountCents,
			warnings: grantWarnings(grant)
		};
	});
	// Released before the share of each grant was kept: it cannot be told what was already taken
	const untraced = years.filter(
		(other) =>
			other.endDate < year.startDate &&
			!other.grantReleases.length &&
			grants.some(
				(grant) => grant.releasedUntil < other.endDate && grantReleasedAt(grant, other, month) > 0
			)
	);
	// What 131 should hold: the payments linked, otherwise the amount granted
	const booked = rows
		.filter((row) =>
			row.receipts.length
				? row.receipts.some((receipt) => receipt.date <= year.endDate)
				: row.startDate <= year.endDate
		)
		.map((row) => ({
			finished: row.finished,
			amountCents: row.receipts.length
				? row.receipts
						.filter((receipt) => receipt.date <= year.endDate)
						.reduce((sum, receipt) => sum + receipt.amountCents, 0)
				: row.amountCents
		}));
	const net = (keep: (code: string) => boolean) =>
		sums
			.filter((row) => keep(row.accountCode))
			.reduce((sum, row) => sum + (row._sum.creditCents ?? 0) - (row._sum.debitCents ?? 0), 0);
	const releasedBalance = -net((code) => code.startsWith(grantAccount));
	const released = (list: typeof rows) =>
		list.reduce((sum, row) => sum + row.beforeCents + (current ? row.releaseCents : 0), 0);
	const releasedGaps = [rows, rows.filter((row) => !row.finished)].map(
		(list) => releasedBalance - released(list)
	);
	return {
		year,
		rows,
		totalCents: rows.reduce((sum, row) => sum + row.releaseCents, 0),
		posted: !!current,
		/** Changed or added since the release was booked */
		stale: !!current?.grantReleases.length && rows.some((row) => row.dueCents !== row.releaseCents),
		untraced: untraced.map((other) => other.label),
		later: years.filter((other) => other.startDate > year.endDate).map((other) => other.label),
		/** Above zero: booked to 131 without a grant listed here */
		unlistedCents: unlistedCents(net(isGrantAccount), booked),
		/** Above zero: released in 139 without a grant to explain it */
		releasedGapCents: releasedGaps.includes(0) ? 0 : releasedGaps[1]!
	};
}

export async function postRelease(yearId: number) {
	const proposal = await proposeRelease(yearId);
	const { year } = proposal;
	if (year.closed) throw new BusinessError(`L’exercice ${year.label} est clôturé.`);
	if (proposal.posted) throw new BusinessError('La reprise de cet exercice est déjà passée.');
	if (proposal.later.length) {
		throw new BusinessError(
			`La reprise de ${proposal.later.join(', ')} est déjà passée : annulez-la d’abord, elle dépend de celle-ci.`
		);
	}
	if (proposal.untraced.length) {
		throw new BusinessError(
			`La reprise de ${proposal.untraced.join(', ')} a été passée sans le détail par subvention : annulez-la et refaites-la ou, si l’exercice est clôturé, indiquez sur chaque subvention ce qui est déjà repris.`
		);
	}
	const rows = proposal.rows.filter((row) => row.releaseCents !== 0);
	const lines = grantLines(proposal.totalCents);
	if (!lines.length) throw new BusinessError('Aucune subvention à reprendre.');
	return db().$transaction(async (tx) => {
		await post(
			tx,
			{
				journal: 'OD',
				date: year.endDate,
				label: `Quote-part de subventions d’investissement au ${formatDate(year.endDate)}`,
				pieceRef: `SUB-${year.label}`,
				pieceDate: year.endDate,
				lines
			},
			source(yearId)
		);
		await tx.grantRelease.createMany({
			data: rows.map((row) => ({
				grantId: row.id,
				fiscalYearId: yearId,
				amountCents: row.releaseCents
			}))
		});
	});
}

export async function cancelRelease(yearId: number) {
	const { year, later } = await proposeRelease(yearId);
	if (year.closed) {
		throw new BusinessError(
			`L’exercice ${year.label} est clôturé : corrigez la subvention, l’écart sera repris sur l’exercice ouvert.`
		);
	}
	if (later.length) {
		throw new BusinessError(`Annulez d’abord la reprise de ${later.join(', ')}.`);
	}
	return db().$transaction(async (tx) => {
		await reverseSource(tx, source(yearId), ['OD']);
		await tx.grantRelease.deleteMany({ where: { fiscalYearId: yearId } });
	});
}
