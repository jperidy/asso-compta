import { BusinessError } from '#lib/server/errors';
import { redirectWith } from '#lib/server/flash';
import { action, files } from '#lib/server/forms';
import { equipmentOr404 } from '#lib/server/inventory-page';
import { removePhoto, setPhoto } from '#lib/server/services/inventory';

export const load = async ({ params }) => ({ item: await equipmentOr404(params.id) });

export const actions = {
	save: action(async (data, { params, cookies }) => {
		await equipmentOr404(params.id);
		const [file] = files(data, 'photo');
		if (!file) throw new BusinessError('Choisissez une photo.');
		await setPhoto(Number(params.id), file);
		redirectWith(cookies, `/inventaire/${params.id}`, 'Photo enregistrée.');
	}),
	delete: action(async (_, { params, cookies }) => {
		await removePhoto(Number(params.id));
		redirectWith(cookies, `/inventaire/${params.id}`, 'Photo retirée.');
	})
};
