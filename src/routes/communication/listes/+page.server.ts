import { listMailingLists } from '#lib/server/services/mail-lists';

export const load = async () => ({ lists: await listMailingLists() });
