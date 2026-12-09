import { BusinessError } from '#lib/server/errors';
import { agreementOr404 } from '#lib/server/agreement-page';
import { action, files, id, parse } from '#lib/server/forms';
import { removeDocument } from '#lib/server/services/agreements';
import { attach } from '#lib/server/services/attachments';

export const load = async ({ params }) => ({ agreement: await agreementOr404(params.id) });

export const actions = {
	attach: action(async (data, { params }) => {
		await agreementOr404(params.id);
		const list = files(data);
		if (!list.length) throw new BusinessError('Choisissez un fichier.');
		for (const file of list) await attach({ agreementId: Number(params.id) }, file);
		return { done: 'Document ajouté.' };
	}),
	detach: action(async (data, { params }) => {
		await removeDocument(Number(params.id), parse({ file: id }, data).file);
		return { done: 'Document retiré.' };
	})
};
