import { listManualEntries } from '#lib/server/services/manual-entries';

export const load = async () => ({ entries: await listManualEntries() });
