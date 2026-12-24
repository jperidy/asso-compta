import { categoryList, type MemberCategory, type StandingState } from '#lib/domain/members';
import { type AudienceCriteria, emptyCriteria } from '#lib/domain/mail-audience';

const states: StandingState[] = ['CURRENT', 'UPCOMING', 'EXPIRED', 'NONE'];

const taken = (data: FormData, name: string) => {
	const year = Number(data.get(`${name}Year`));
	const answer = data.get(name);
	return Number.isInteger(year) && year > 1999 && (answer === 'yes' || answer === 'no')
		? { year, taken: answer === 'yes' }
		: null;
};

export function readCriteria(data: FormData): AudienceCriteria {
	const many = (name: string) => data.getAll(name).map(String);
	const users = data.get('users');
	return {
		...emptyCriteria,
		years: many('years').map(Number).filter(Number.isInteger),
		categories: many('categories').filter((c): c is MemberCategory =>
			categoryList.includes(c as MemberCategory)
		),
		membership: many('membership').filter((s): s is StandingState =>
			states.includes(s as StandingState)
		),
		licence: many('licence').filter((s): s is StandingState => states.includes(s as StandingState)),
		membershipTaken: taken(data, 'membershipTaken'),
		licenceTaken: taken(data, 'licenceTaken'),
		groups: many('groups').map(Number).filter(Number.isInteger),
		users: users === 'all' || users === 'admin' ? users : '',
		bought: String(data.get('bought') ?? '')
			.trim()
			.slice(0, 100)
	};
}
