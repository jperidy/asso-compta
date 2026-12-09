import { BusinessError } from '#lib/server/errors';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, files } from '#lib/server/forms';
import { purchaseOr404 } from '#lib/server/purchase-page';
import { attach } from '#lib/server/services/attachments';

export const load = async ({ params, url }) => ({
	purchase: await purchaseOr404(params.id),
	fileRejected: url.searchParams.has('fichier-refuse')
});

export const actions = {
	attach: action(async (data, { params, cookies }) => {
		const list = files(data);
		if (!list.length) throw new BusinessError('Choisissez un fichier.');
		for (const file of list) await attach({ purchaseId: Number(params.id) }, file);
		redirectWith(cookies, cameFrom(data, `/depenses/${params.id}`), 'Justificatif ajouté.');
	})
};
