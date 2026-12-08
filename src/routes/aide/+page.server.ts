import { installedVersion } from '#lib/server/updates';

export const load = () => ({ version: installedVersion });
