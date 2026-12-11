import { listDrafts } from '#lib/server/services/drafts';

export const load = async () => ({ drafts: await listDrafts() });
