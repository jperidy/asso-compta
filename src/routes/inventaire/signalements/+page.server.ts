import { z } from 'zod';
import { redirectWith } from '#lib/server/flash';
import { action, id, parse } from '#lib/server/forms';
import { closeReport, openReports } from '#lib/server/services/inventory';

export const load = async () => ({ reports: await openReports() });

export const actions = {
	default: action(async (data, { cookies }) => {
		const input = parse({ id, state: z.enum(['HANDLED', 'DISMISSED']) }, data);
		await closeReport(input.id, input.state);
		redirectWith(
			cookies,
			'/inventaire/signalements',
			input.state === 'HANDLED' ? 'Signalement noté comme traité.' : 'Signalement écarté.'
		);
	})
};
