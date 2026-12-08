import { redirect } from '@sveltejs/kit';
import { backupStatus, createBackup, listBackups, restoreBackup } from '#lib/server/backup';
import { BusinessError } from '#lib/server/errors';
import { action, files, parse } from '#lib/server/forms';
import { z } from 'zod';

export const load = async () => ({
	backups: await listBackups(),
	status: await backupStatus()
});

export const actions = {
	create: action(async () => {
		await createBackup();
		return { done: 'Sauvegarde créée.' };
	}),
	restore: action(async (data) => {
		parse({ confirmation: z.literal('RESTAURER', 'Saisissez RESTAURER pour confirmer.') }, data);
		const [file] = files(data);
		if (!file) throw new BusinessError('Choisissez un fichier de sauvegarde.');
		await restoreBackup(Buffer.from(await file.arrayBuffer()), {
			keepAccounts: data.has('keepAccounts')
		});
		redirect(303, '/connexion');
	})
};
