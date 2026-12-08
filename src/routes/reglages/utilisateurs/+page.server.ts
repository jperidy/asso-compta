import { listUsers } from '#lib/server/services/users';

export const load = async () => ({ users: await listUsers() });
