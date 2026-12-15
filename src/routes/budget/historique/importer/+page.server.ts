import { isAdmin } from '#lib/domain/permissions';
import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { today } from '#lib/domain/dates';
import { BusinessError } from '#lib/server/errors';
import { redirectWith } from '#lib/server/flash';
import { action, files, parse } from '#lib/server/forms';
import { importPastAccounts } from '#lib/server/services/past-accounts';

const admin = (user?: { access: string } | null) => {
	if (!isAdmin(user)) error(403, 'Réservé aux administrateurs.');
};

export const load = ({ locals }) => {
	admin(locals.user);
	return { lastYear: Number(today().slice(0, 4)) - 1 };
};

/** Bookkeeping software writes these files in UTF-8 or in the Western European encoding */
function decode(bytes: ArrayBuffer) {
	try {
		return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
	} catch {
		return new TextDecoder('windows-1252').decode(bytes);
	}
}

export const actions = {
	default: action(async (data, { locals, cookies }) => {
		admin(locals.user);
		const { year } = parse({ year: z.coerce.number().int().min(2000).max(2100) }, data);
		const [file] = files(data);
		if (!file) throw new BusinessError('Choisissez un fichier.');
		await importPastAccounts(year, decode(await file.arrayBuffer()));
		redirectWith(cookies, '/budget/historique', `Année ${year} reprise.`);
	})
};
