import { BusinessError } from '#lib/server/errors';
import { action, files, id, parse } from '#lib/server/forms';
import { equipmentOr404 } from '#lib/server/inventory-page';
import { attach } from '#lib/server/services/attachments';
import { removeDocument } from '#lib/server/services/inventory';

export const load = async ({ params }) => ({ item: await equipmentOr404(params.id) });

export const actions = {
	attach: action(async (data, { params }) => {
		await equipmentOr404(params.id);
		const list = files(data);
		if (!list.length) throw new BusinessError('Choisissez un fichier.');
		for (const file of list) await attach({ equipmentId: Number(params.id) }, file);
		return { done: 'Document ajouté.' };
	}),
	detach: action(async (data, { params }) => {
		await removeDocument(Number(params.id), parse({ file: id }, data).file);
		return { done: 'Document retiré.' };
	})
};
