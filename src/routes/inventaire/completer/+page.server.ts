import { BusinessError } from '#lib/server/errors';
import { redirectWith } from '#lib/server/flash';
import { action, files, text } from '#lib/server/forms';
import { fillEquipment, incompleteEquipment } from '#lib/server/services/inventory';

const skippedIn = (value: string | null) =>
	(value ?? '')
		.split(',')
		.map(Number)
		.filter((id) => Number.isInteger(id) && id > 0);

export const load = async ({ url, cookies }) => {
	const skipped = skippedIn(url.searchParams.get('passes'));
	const todo = await incompleteEquipment(skipped);
	const current = todo[0];
	if (!current) redirectWith(cookies, '/inventaire', 'Toutes les fiches sont complètes.');
	const { item, missing } = current;
	return {
		item: {
			id: item.id,
			name: item.name,
			category: item.category?.name ?? '',
			fleet: item.fleet?.name ?? '',
			location: item.location,
			kind: item.kind,
			serialNumber: item.serialNumber,
			photoId: item.photoId
		},
		missing,
		remaining: todo.length,
		skipHref: `/inventaire/completer?passes=${[...skipped, item.id].join(',')}`
	};
};

export const actions = {
	default: action(async (data, { url, cookies }) => {
		const id = Number(data.get('id'));
		if (!Number.isInteger(id) || id < 1) throw new BusinessError('Fiche introuvable.');
		const [photo] = files(data, 'photo');
		await fillEquipment(id, { serialNumber: text.parse(data.get('serialNumber') ?? ''), photo });
		const skipped = skippedIn(url.searchParams.get('passes'));
		redirectWith(
			cookies,
			`/inventaire/completer${skipped.length ? `?passes=${skipped.join(',')}` : ''}`,
			'Fiche complétée.'
		);
	})
};
