import { error } from '@sveltejs/kit';
import { getCount } from '#lib/server/services/cash';
import { getOrganization } from '#lib/server/services/directory';

export const load = async ({ params }) => {
	const count = await getCount(Number(params.id));
	if (!count) error(404, 'Comptage introuvable.');
	const organization = await getOrganization();
	return {
		organization: organization.name,
		count: { ...count, gapCents: count.countedCents - count.expectedCents }
	};
};
