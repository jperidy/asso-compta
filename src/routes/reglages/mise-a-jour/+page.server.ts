import { redirect } from '@sveltejs/kit';
import { checkPassword, clientAddress } from '#lib/server/auth';
import { BusinessError } from '#lib/server/errors';
import { action, parse } from '#lib/server/forms';
import { canUpdateItself, startUpdate, updateRun } from '#lib/server/self-update';
import { installedVersion, isNewer, latestRelease, updateCommands } from '#lib/server/updates';
import { z } from 'zod';

const newerRelease = async () => {
	const latest = await latestRelease();
	return latest && isNewer(latest.version, installedVersion) ? latest : null;
};

export const load = async ({ url }) => ({
	version: installedVersion,
	release: await newerRelease(),
	supported: canUpdateItself(),
	run: updateRun(),
	commands: updateCommands(url.origin)
});

export const actions = {
	start: action(async (data, event) => {
		const { locals, url } = event;
		const { password } = parse(
			{ password: z.string().min(1, 'Saisissez votre mot de passe.') },
			data
		);
		await checkPassword(locals.user!.email, password, undefined, clientAddress(event));
		const release = await newerRelease();
		if (!release) throw new BusinessError('Aucune nouvelle version à installer.');
		startUpdate(release.version, url.origin);
		redirect(303, '/reglages/mise-a-jour');
	})
};
