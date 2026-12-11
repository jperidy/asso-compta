import { listVariables } from '#lib/server/services/budget-versions';

export const load = async () => ({ variables: await listVariables() });
