import { listContacts } from '#lib/server/services/directory';

export const load = async () => ({ contacts: await listContacts() });
