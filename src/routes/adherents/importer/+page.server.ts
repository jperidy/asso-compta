import { decodeText } from '#lib/domain/csv';
import { decisionKey } from '#lib/domain/members-import';
import { BusinessError } from '#lib/server/errors';
import { action, files } from '#lib/server/forms';
import {
	applyImport,
	isNature,
	isTitleCategory,
	previewImport,
	type Decisions
} from '#lib/server/services/members';

const read = async (data: FormData, name: string) => {
	const [file] = files(data, name);
	return file ? decodeText(new Uint8Array(await file.arrayBuffer())) : '';
};

const text = (data: FormData, name: string) => String(data.get(name) ?? '');

function decisionsOf(data: FormData): Decisions {
	const found: Decisions = {};
	for (const [index, key] of data.getAll('classify').entries()) {
		const nature = String(data.get(`nature-${index}`) ?? '');
		const category = String(data.get(`category-${index}`) ?? '');
		if (!isNature(nature)) continue;
		found[String(key)] = {
			nature,
			category: nature === 'MEMBERSHIP' && isTitleCategory(category) ? category : null
		};
	}
	return found;
}

const limit = 12_000_000;

export const actions = {
	analyse: action(async (data) => {
		const contents = {
			clients: await read(data, 'clients'),
			titles: await read(data, 'titles'),
			orders: await read(data, 'orders')
		};
		const fileNames = (['clients', 'titles', 'orders'] as const)
			.map((name) => files(data, name)[0]?.name)
			.filter(Boolean)
			.join(', ');
		const given = Object.fromEntries(Object.entries(contents).filter(([, value]) => value));
		const { plan } = await previewImport(given, {});
		return {
			preview: {
				...contents,
				fileNames,
				persons: plan.persons.length,
				newPersons: plan.persons.filter((p) => p.isNew).length,
				titles: plan.titles.length,
				newTitles: plan.titles.filter((t) => t.isNew).length,
				orders: plan.orders.length,
				newOrders: plan.orders.filter((o) => o.isNew).length,
				byCategory: plan.byCategory,
				toClassify: plan.toClassify.map((u) => ({ ...u, key: decisionKey(u.type, u.title) })),
				toCheck: plan.toCheck.slice(0, 60),
				toCheckCount: plan.toCheck.length,
				excluded: plan.excluded.slice(0, 30),
				excludedCount: plan.excluded.length
			}
		};
	}),
	confirm: action(async (data) => {
		const contents = {
			clients: text(data, 'clients'),
			titles: text(data, 'titles'),
			orders: text(data, 'orders')
		};
		if (Object.values(contents).some((value) => value.length > limit)) {
			throw new BusinessError('Un fichier est trop gros pour être importé.');
		}
		const given = Object.fromEntries(Object.entries(contents).filter(([, value]) => value));
		const result = await applyImport(given, decisionsOf(data), [text(data, 'fileNames')]);
		return {
			done: `${result.persons} personnes ajoutées, ${result.updated} mises à jour, ${result.titles} titres et ${result.orders} achats ajoutés.`
		};
	})
};
