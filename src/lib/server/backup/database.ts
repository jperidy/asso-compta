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
	'attachment',
	'sequence',
	'activityLog',
	'archivedRecord',
	'bankAccount',
	'bankTransaction',
	'assetLine',
	'externalAsset',
	'assetShare',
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
	'household',
	'person',
	'subscription',
	'personOrder',
	'titleRule',
	'mailAddress',
	'mailGroup',
	'mailGroupMember',
	'mailAudience',
	'mailSender',
	'mailCampaign',
	'mailRecipient',
	'mailTestAddress',
	'mailTestSend'
] as const;

// Rows may reference an earlier row of their own table
const selfReferencing: Partial<Record<(typeof models)[number], string>> = {
	salesDocument: 'sourceId',
	journalEntry: 'reversesId',
	assembly: 'parentId',
	person: 'payerId'
};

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
						: model === 'organization'
							? { smtpPassword: false }
							: undefined;
				dump.tables[model] = (await table(tx, model).findMany(omit && { omit })).map(encode);
			}
			return dump;
		},
		{ timeout: 120000 }
	);

// Nothing else refers to them: they can stay while everything else is replaced
const accounts: readonly string[] = ['user', 'userToken', 'session', 'loginAttempt'];

async function accountsByEmail(tx: Tx, dump: Dump) {
	const current = new Map((await tx.user.findMany()).map((user) => [user.email, user.id]));
	const former = new Map((dump.tables.user ?? []).map((user) => [user.id, String(user.email)]));
	return (id: unknown) => current.get(former.get(id) ?? '') ?? null;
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
				if (self) await table(tx, model).updateMany({ data: { [self]: null } });
				await table(tx, model).deleteMany();
			}
			// Kept accounts have their own numbers: an employee finds theirs again by e-mail
			const account = keepAccounts ? await accountsByEmail(tx, dump) : null;
			for (const model of replaced) {
				const self = selfReferencing[model];
				const rows = (dump.tables[model] ?? []).map(decode);
				if (account && model === 'employee')
					for (const row of rows) row.userId = account(row.userId);
				if (self) rows.sort((a, b) => Number(a.id) - Number(b.id));
				// An ensemble may have been put in one created after it: those above come first
				if (model === 'assembly') {
					const byId = new Map(rows.map((row) => [row.id, row]));
					const depth = (row: Row) => {
						let levels = 0;
						for (let at = byId.get(row.parentId); at && levels < 20; at = byId.get(at.parentId))
							levels++;
						return levels;
					};
					rows.sort((a, b) => depth(a) - depth(b) || Number(a.id) - Number(b.id));
				}
				for (let start = 0; start < rows.length; start += 500) {
					const data = rows.slice(start, start + 500);
					if (self) for (const row of data) await table(tx, model).createMany({ data: [row] });
					else await table(tx, model).createMany({ data });
				}
			}
		},
		{ timeout: 600000 }
	);
