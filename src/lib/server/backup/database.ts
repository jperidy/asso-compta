import { db, type Tx } from '../db';
import { BusinessError } from '../errors';

type Row = Record<string, unknown>;

export interface Dump {
	migrations: string[];
	tables: Record<string, Row[]>;
}

/** Every model, those referenced by a foreign key before those referencing them */
export const models = [
	'organization',
	'staffRate',
	'user',
	'userToken',
	'employee',
	'workContract',
	'workDay',
	'overtimeDeclaration',
	'payrollSheet',
	'session',
	'loginAttempt',
	'fiscalYear',
	'accountantReview',
	'budgetLine',
	'loan',
	'loanInstalment',
	'loanDrawdown',
	'budgetVariable',
	'budgetVersion',
	'account',
	'category',
	'contact',
	'importBatch',
	'axisValue',
	'purchase',
	'purchaseLine',
	'salesDocument',
	'salesLine',
	'investmentItem',
	'equipmentCategory',
	'fleet',
	'assembly',
	'equipment',
	'funder',
	'supplierAlias',
	'agreement',
	'agreementInstalment',
	'expenseDraft',
	'donationReceipt',
	'investmentGrant',
	'membership',
	'product',
	'journalEntry',
	'journalLine',
	'sequence',
	'activityLog',
	'archivedRecord',
	'bankAccount',
	'bankTransaction',
	'assetLine',
	'grantReceipt',
	'grantAsset',
	'grantRelease',
	'externalAsset',
	'assetShare',
	'household',
	'person',
	'teamMember',
	'teamEvent',
	'teamAction',
	'attachment',
	'teamActionDependency',
	'teamActionWatcher',
	'teamActionSlot',
	'teamActionNote',
	'reservedTime',
	'schoolHoliday',
	'equipmentEvent',
	'equipmentReport',
	'costAllocation',
	'costAllocationShare',
	'cashCount',
	'bankMatch',
	'invoicePayment',
	'salesPayment',
	'externalAccountMap',
	'bankRule',
	'budget',
	'pastAmount',
	'activityAccount',
	'activityBudget',
	'landingAdjustment',
	'subscription',
	'personOrder',
	'titleRule',
	'mailAddress',
	'mailGroup',
	'mailGroupMember',
	'mailAudience',
	'mailSender',
	'mailSenderUser',
	'mailCampaign',
	'mailRecipient',
	'mailTestAddress',
	'mailTestSend'
] as const;

// Rows may reference an earlier row of their own table
const selfReferencing: Partial<Record<(typeof models)[number], string[]>> = {
	salesDocument: ['sourceId'],
	journalEntry: ['reversesId'],
	assembly: ['parentId'],
	person: ['payerId'],
	teamAction: ['parentId']
};

const cleared = (columns: string[]) => Object.fromEntries(columns.map((column) => [column, null]));

interface Table {
	findMany(args?: object): Promise<Row[]>;
	createMany(args: { data: Row[] }): Promise<unknown>;
	deleteMany(args?: object): Promise<unknown>;
	updateMany(args: object): Promise<unknown>;
}

const table = (tx: Tx, model: (typeof models)[number]) => tx[model] as unknown as Table;

async function migrations(tx: Tx) {
	const rows = await tx.$queryRawUnsafe<{ migration_name: string }[]>(
		'SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL ORDER BY 1'
	);
	return rows.map((row) => row.migration_name);
}

// JSON has no binary type: the logo is the only such value
const encode = (row: Row) =>
	Object.fromEntries(
		Object.entries(row).map(([key, value]) => [
			key,
			value instanceof Uint8Array ? { base64: Buffer.from(value).toString('base64') } : value
		])
	);

const decode = (row: Row) =>
	Object.fromEntries(
		Object.entries(row).map(([key, value]) => {
			const base64 = (value as { base64?: unknown } | null)?.base64;
			return [key, typeof base64 === 'string' ? Buffer.from(base64, 'base64') : value];
		})
	);

/** The same content whichever database holds it, so a backup can move from one to the other */
export const dumpDatabase = () =>
	db().$transaction(
		async (tx) => {
			const dump: Dump = { migrations: await migrations(tx), tables: {} };
			for (const model of models) {
				// Columns hidden by default must be part of a backup
				const omit =
					model === 'salesDocument'
						? { costing: false }
						: model === 'organization' || model === 'mailSender'
							? { smtpPassword: false }
							: undefined;
				dump.tables[model] = (await table(tx, model).findMany(omit && { omit })).map(encode);
			}
			return dump;
		},
		{ timeout: 120000 }
	);

// They can stay while everything else is replaced; what refers to them is in `accountLinks`
const accounts: readonly string[] = ['user', 'userToken', 'session', 'loginAttempt'];

/** Rows naming an account by its number, and what becomes of one whose person has no account here */
const accountLinks: Partial<
	Record<(typeof models)[number], { column: string; missing: 'empty' | 'drop' | 'keepAuthor' }>
> = {
	employee: { column: 'userId', missing: 'empty' },
	teamMember: { column: 'userId', missing: 'empty' },
	activityLog: { column: 'userId', missing: 'empty' },
	mailSenderUser: { column: 'userId', missing: 'drop' },
	mailTestAddress: { column: 'userId', missing: 'drop' },
	mailTestSend: { column: 'userId', missing: 'keepAuthor' },
	mailCampaign: { column: 'authorId', missing: 'keepAuthor' }
};

/**
 * Kept accounts have their own numbers: a person is found again by e-mail. The author of a message who
 * has no account here gets a closed one, without password nor rights, rather than someone else's name.
 */
async function accountsByEmail(tx: Tx, dump: Dump) {
	const current = new Map((await tx.user.findMany()).map((user) => [user.email, user.id]));
	const former = new Map((dump.tables.user ?? []).map((user) => [user.id, user]));
	const closed = new Set<number>();
	for (const [model, link] of Object.entries(accountLinks)) {
		if (link.missing !== 'keepAuthor') continue;
		for (const row of dump.tables[model] ?? []) {
			const user = former.get(row[link.column]);
			if (!user || current.has(String(user.email))) continue;
			const { id } = await tx.user.create({
				data: { email: String(user.email), name: String(user.name), active: false, access: '' }
			});
			current.set(String(user.email), id);
			closed.add(id);
		}
	}
	return (formerId: unknown, missing: string) => {
		const id = current.get(String(former.get(formerId)?.email ?? '')) ?? null;
		// A closed account only carries a name: no right comes with it
		return id !== null && closed.has(id) && missing !== 'keepAuthor' ? null : id;
	};
}

/** Replaces the whole content, or nothing at all */
export const loadDatabase = (dump: Dump, { keepAccounts = false } = {}) =>
	db().$transaction(
		async (tx) => {
			// SQLite and MySQL name their migrations alike: the latest one is the version
			if ((await migrations(tx)).at(-1) !== dump.migrations.at(-1)) {
				throw new BusinessError('Cette sauvegarde vient d’une autre version de l’application.');
			}
			const replaced = models.filter((model) => !keepAccounts || !accounts.includes(model));
			for (const model of [...replaced].reverse()) {
				const self = selfReferencing[model];
				if (self) await table(tx, model).updateMany({ data: cleared(self) });
				await table(tx, model).deleteMany();
			}
			const account = keepAccounts ? await accountsByEmail(tx, dump) : null;
			for (const model of replaced) {
				const self = selfReferencing[model];
				let rows = (dump.tables[model] ?? []).map(decode);
				const link = accountLinks[model];
				if (account && link) {
					rows = rows.map((row) => ({
						...row,
						[link.column]: account(row[link.column], link.missing)
					}));
					if (link.missing !== 'empty') rows = rows.filter((row) => row[link.column] !== null);
				}
				// A row may point to one with a higher number (a payer added after the child, an ensemble
				// put in one created later): every row goes in without that link, then the links are set
				const links = self
					? rows.flatMap((row) =>
							self
								.filter((column) => row[column] != null)
								.map((column) => ({ id: row.id, column, to: row[column] }))
						)
					: [];
				const data = self ? rows.map((row) => ({ ...row, ...cleared(self) })) : rows;
				for (let start = 0; start < data.length; start += 500) {
					await table(tx, model).createMany({ data: data.slice(start, start + 500) });
				}
				for (const link of links) {
					await table(tx, model).updateMany({
						where: { id: link.id },
						data: { [link.column]: link.to }
					});
				}
			}
		},
		{ timeout: 600000 }
	);
