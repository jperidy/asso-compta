import { criterionProblem, readCriterion, type Criterion } from '#lib/domain/mail-audience';
import { BusinessError } from './errors';

/** The criteria of the form: `row` lists the lines shown, each with its fields named `<field>_<row>` */
export function readCriteria(data: FormData): Criterion[] {
	return data.getAll('row').map((row) => {
		const one = (name: string) => data.get(`${name}_${row}`) ?? undefined;
		const many = (name: string) => data.getAll(`${name}_${row}`);
		const has = one('has');
		const criterion = readCriterion({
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
		if (!criterion)
			throw new BusinessError('Un critère n’est pas valide : retirez-le et refaites-le.');
		const problem = criterionProblem(criterion);
		if (problem) throw new BusinessError(problem);
		return criterion;
	});
}
