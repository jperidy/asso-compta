import { backupStatus } from '#lib/server/backup';
import { readConfig } from '#lib/server/config';
import { BusinessError } from '#lib/server/errors';
import { action } from '#lib/server/forms';
import { canUpdateItself, updateRun } from '#lib/server/self-update';
import { isMailConfigured } from '#lib/server/services/mail';
import {
	forgetLatestRelease,
	installedVersion,
	isNewer,
	latestRelease,
	updateCommands
} from '#lib/server/updates';

export const load = async ({ url }) => {
	const latest = await latestRelease();
	return {
		mailReady: await isMailConfigured(),
		backup: await backupStatus(),
		version: installedVersion,
		latest,
		canCheck: readConfig().updateCheck,
		outdated: latest !== null && isNewer(latest.version, installedVersion),
		commands: updateCommands(url.origin),
		selfUpdate: canUpdateItself(),
		run: updateRun()
	};
};

export const actions = {
	check: action(async () => {
		forgetLatestRelease();
		const latest = await latestRelease();
		if (!latest) {
			throw new BusinessError(
				'Les nouvelles versions n’ont pas pu être vérifiées : réessayez plus tard.'
			);
		}
		return {
			done: isNewer(latest.version, installedVersion)
				? `La version ${latest.version} est disponible.`
				: 'L’application est à jour.'
		};
	})
};
