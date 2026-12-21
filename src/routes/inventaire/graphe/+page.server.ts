import { loadGraph } from '#lib/server/inventory-graph';

export const load = async () => ({ nodes: await loadGraph() });
