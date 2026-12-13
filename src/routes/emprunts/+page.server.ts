import { listLoans, outlook } from '#lib/server/services/loans';

export const load = async () => ({ loans: await listLoans(), outlook: await outlook() });
