import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient as MysqlClient } from './generated/mysql/client';
import { PrismaClient } from './generated/prisma/client';
import { readConfig } from './config';

export const isMysql = (url = readConfig().databaseUrl) => /^(mysql|mariadb):/.test(url);

// Internal pricing holds salary costs: it must be requested explicitly
const omit = {
	salesDocument: { costing: true },
	organization: { smtpPassword: true },
	mailSender: { smtpPassword: true }
} as const;

const sqlite = (url: string) =>
	new PrismaClient({ adapter: new PrismaBetterSqlite3({ url }), omit });

// Both clients come from the same models, so one is typed as the other
const mysql = (url: string) =>
	new MysqlClient({
		adapter: new PrismaMariaDb(url),
		// Concurrent writes must not both pass the same check: one of them fails instead
		transactionOptions: { isolationLevel: 'Serializable' },
		omit
	}) as unknown as ReturnType<typeof sqlite>;

const create = () => {
	const url = readConfig().databaseUrl;
	return isMysql(url) ? mysql(url) : sqlite(url);
};

let client: ReturnType<typeof create> | undefined;

export function db() {
	client ??= create();
	return client;
}

export async function closeDb() {
	await client?.$disconnect();
	client = undefined;
}

export type Tx = Parameters<Parameters<ReturnType<typeof create>['$transaction']>[0]>[0];
