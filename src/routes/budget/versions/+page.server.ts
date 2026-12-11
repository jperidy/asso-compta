import { listVersions } from '#lib/server/services/budget-versions';

export const load = async () => ({ versions: await listVersions() });
