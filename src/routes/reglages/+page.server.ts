import { backupStatus } from '#lib/server/backup';
import { isMailConfigured } from '#lib/server/services/mail';
import { installedVersion, isNewer, latestRelease, updateCommands } from '#lib/server/updates';

export const load = async ({ url }) => {
	const latest = await latestRelease();
	return {
		mailReady: await isMailConfigured(),
		backup: await backupStatus(),
		version: installedVersion,
		latest,
		outdated: latest !== null && isNewer(latest.version, installedVersion),
		commands: updateCommands(url.origin)
	};
};
