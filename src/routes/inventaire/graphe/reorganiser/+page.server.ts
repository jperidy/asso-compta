import { BusinessError } from '#lib/server/errors';
import { redirectWith } from '#lib/server/flash';
import { action, text } from '#lib/server/forms';
import { loadGraph } from '#lib/server/inventory-graph';
import { moveInGraph } from '#lib/server/services/inventory';
import { readMoves } from '#lib/domain/inventory-graph';

export const load = async () => ({ nodes: await loadGraph() });

export const actions = {
	default: action(async (data, { cookies }) => {
		const moves = readMoves(text.parse(data.get('moves') ?? ''));
		if (!moves)
			throw new BusinessError('Ces déplacements ne sont pas lisibles : rechargez la page.');
		const count = await moveInGraph(moves);
		redirectWith(
			cookies,
			'/inventaire/graphe',
			count > 1 ? `${count} déplacements enregistrés.` : 'Déplacement enregistré.'
		);
	})
};
