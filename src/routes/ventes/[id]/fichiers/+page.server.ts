import { BusinessError } from '#lib/server/errors';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, files } from '#lib/server/forms';
import { saleOr404, saleTitle } from '#lib/server/sale-page';
import { attach } from '#lib/server/services/attachments';

export const load = async ({ params }) => {
	const sale = await saleOr404(params.id);
	return { id: sale.id, title: saleTitle(sale), attachments: sale.attachments };
};

export const actions = {
	attach: action(async (data, { params, cookies }) => {
		const list = files(data);
		if (!list.length) throw new BusinessError('Choisissez un fichier.');
		for (const file of list) await attach({ salesDocumentId: Number(params.id) }, file);
		redirectWith(cookies, cameFrom(data, `/ventes/${params.id}`), 'Fichier ajouté.');
	})
};
