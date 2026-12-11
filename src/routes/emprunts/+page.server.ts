import { listLoans } from '#lib/server/services/loans';

export const load = async () => ({ loans: await listLoans() });
