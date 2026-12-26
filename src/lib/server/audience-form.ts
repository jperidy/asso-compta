import {
	criterionLabels,
	criterionProblem,
	emptyCriterion,
	readCriterion,
	type Criterion,
	type CriterionKind
} from '#lib/domain/mail-audience';
import { BusinessError } from './errors';

/** A submitted form or the parameters of an address */
interface Fields {
	get(name: string): unknown;
	getAll(name: string): unknown[];
}

function readRow(data: Fields, row: unknown) {
	const one = (name: string) => data.get(`${name}_${row}`) ?? undefined;
	const many = (name: string) => data.getAll(`${name}_${row}`);
	const has = one('has');
	return readCriterion({
		kind: one('kind'),
		has: has === 'yes' ? true : has === 'no' ? false : undefined,
		types: many('types'),
		years: many('years'),
		states: many('states'),
		product: one('product'),
		traits: many('traits'),
		groups: many('groups'),
		users: one('users')
	});
}

/** The criteria of the form: `row` lists the lines shown, each with its fields named `<field>_<row>` */
export function readCriteria(data: Fields): Criterion[] {
	return data.getAll('row').map((row) => {
		const criterion = readRow(data, row);
		if (!criterion)
			throw new BusinessError('Un critère n’est pas valide : retirez-le et refaites-le.');
		const problem = criterionProblem(criterion);
		if (problem) throw new BusinessError(problem);
		return criterion;
	});
}

/**
 * The criteria that filter a list, read from its address. Unlike an audience, a line still incomplete is
 * shown with what it lacks and asks nothing yet. `ajouter` and `retirer` are buttons of the filter form.
 */
export function readFilter(params: Fields) {
	const removed = params.get('retirer');
	const rows: { key: number; criterion: Criterion; problem: string | null }[] = [];
	let unreadable = false;
	for (const row of new Set(params.getAll('row'))) {
		const key = Number(row);
		if (row === removed) continue;
		const criterion = Number.isSafeInteger(key) && key >= 0 ? readRow(params, row) : null;
		if (criterion) rows.push({ key, criterion, problem: criterionProblem(criterion) });
		else unreadable = true;
	}
	const kind = (Object.keys(criterionLabels) as CriterionKind[]).find(
		(k) => k === params.get('ajouter')
	);
	let added: number | null = null;
	if (kind) {
		added = Math.max(-1, ...rows.map((r) => r.key)) + 1;
		const criterion = emptyCriterion(kind);
		rows.push({ key: added, criterion, problem: criterionProblem(criterion) });
	}
	return { rows, added, unreadable };
}
