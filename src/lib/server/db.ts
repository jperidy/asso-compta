import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaClient } from './generated/prisma/client';
import { readConfig } from './config';

const create = () =>
	new PrismaClient({
		adapter: new PrismaBetterSqlite3({ url: readConfig().databaseUrl }),
		// Internal pricing holds salary costs: it must be requested explicitly
		omit: { salesDocument: { costing: true }, organization: { smtpPassword: true } }
	});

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
