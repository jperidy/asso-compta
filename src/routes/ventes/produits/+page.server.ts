import { isEnabled } from '#lib/domain/modules';
import { levelForPath } from '#lib/domain/permissions';
import { matchesText } from '#lib/domain/search';
import { disabledModules } from '#lib/server/organization';
import { tillProducts } from '#lib/server/services/products';

export const load = async ({ url, locals }) => {
	const search = url.searchParams.get('q') ?? '';
	const state = url.searchParams.get('etat') ?? '';
	const till = isEnabled('/comptoir', await disabledModules());
	const all = await tillProducts({ all: true });
	const kept = {
		caisse: (p: (typeof all)[number]) => p.atCounter,
		actifs: (p: (typeof all)[number]) => p.active,
		masques: (p: (typeof all)[number]) => !p.active && !(till && p.atCounter)
	}[state];
	return {
		products: all
			.filter((p) => (!kept || kept(p)) && matchesText(search, p.name, p.unit))
			.sort((a, b) => a.name.localeCompare(b.name, 'fr')),
		search,
		state,
		total: all.length,
		till,
		// The form of the till also holds the picture and the sale at the till
		base:
			till && levelForPath(locals.user?.access, '/comptoir') === 'write'
				? '/comptoir/produits'
				: '/ventes/produits'
	};
};
