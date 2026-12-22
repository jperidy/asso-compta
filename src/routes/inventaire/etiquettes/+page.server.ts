import { inGroup } from '#lib/server/inventory-groups';
import { listEquipment, publicCodes } from '#lib/server/services/inventory';

export const load = async ({ url }) => {
	const picked = url.searchParams.getAll('fiche').map(Number);
	const group = url.searchParams.get('groupe');
	const items = (await listEquipment()).filter((item) => item.state !== 'DISPOSED');
	const chosen = picked.length
		? items.filter((item) => picked.includes(item.id))
		: items.filter((item) => !group || inGroup(group)(item));
	const codes = await publicCodes(chosen.map((item) => item.id));
	return {
		backLabel:
			picked.length === 1
				? (items.find((item) => item.id === picked[0])?.name ?? 'Matériel')
				: group
					? 'Groupe'
					: 'Inventaire',
		back:
			picked.length === 1
				? `/inventaire/${picked[0]}`
				: group
					? `/inventaire/groupe/${group}`
					: '/inventaire',
		labels: chosen.map((item) => ({
			id: item.id,
			reference: item.reference,
			name: item.name,
			link: `${url.origin}/m/${codes.get(item.id)}`
		}))
	};
};
