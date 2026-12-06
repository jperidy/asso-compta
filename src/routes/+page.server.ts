import { dashboard } from '#lib/server/services/dashboard';

export const load = ({ locals }) => dashboard(undefined, locals.user?.role);
