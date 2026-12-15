import { isAdmin } from '#lib/domain/permissions';
import { error } from '@sveltejs/kit';
import { BusinessError } from '#lib/server/errors';
import { redirectWith } from '#lib/server/flash';
import { action, files } from '#lib/server/forms';
import { attach } from '#lib/server/services/attachments';
import { getManualEntry } from '#lib/server/services/manual-entries';

const entryOr404 = async (id: string | undefined, user?: { access: string } | null) => {
	if (!isAdmin(user)) error(403, 'Réservé aux administrateurs.');
	const entry = await getManualEntry(Number(id) || 0);
	if (!entry) error(404, 'Écriture introuvable.');
	return entry;
};

export const load = async ({ params, url, locals }) => ({
	entry: await entryOr404(params.id, locals.user),
	fileRejected: url.searchParams.has('fichier-refuse')
});

export const actions = {
	attach: action(async (data, { params, cookies, locals }) => {
		const entry = await entryOr404(params.id, locals.user);
		const list = files(data);
		if (!list.length) throw new BusinessError('Choisissez un fichier.');
		for (const file of list) await attach({ journalEntryId: entry.id }, file);
		redirectWith(cookies, `/exports/od/${entry.id}`, 'Justificatif ajouté.');
	})
};
