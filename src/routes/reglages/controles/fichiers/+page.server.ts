import { action } from '#lib/server/forms';
import { checkFiles, setOrphansAside } from '#lib/server/services/files-check';

export const actions = {
	check: action(async () => ({ report: await checkFiles(), message: '' })),
	aside: action(async () => {
		const { moved, kept } = await setOrphansAside();
		const message = `${moved} fichier(s) mis de côté${kept ? `, ${kept} laissé(s) en place car trop récent(s)` : ''}.`;
		return { report: await checkFiles(), message };
	})
};
