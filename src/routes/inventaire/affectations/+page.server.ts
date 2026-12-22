import { listAllocations } from '#lib/server/services/allocations';

export const load = async () => ({ allocations: await listAllocations() });
