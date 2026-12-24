import {
	categoriesIn,
	categoryLabels,
	standings,
	type MemberCategory,
	type StandingState,
	type Title,
	type ValidityRules
} from './members';

/** What an audience asks for; every filled criterion must hold (the values of one criterion are alternatives) */
export interface AudienceCriteria {
	/** Years of titles or purchases; empty: the year of today */
	years: number[];
	categories: MemberCategory[];
	/** State at the day of the sending */
	membership: StandingState[];
	licence: StandingState[];
	/** Whether a membership (a licence) was taken for a given year */
	membershipTaken: { year: number; taken: boolean } | null;
	licenceTaken: { year: number; taken: boolean } | null;
	groups: number[];
	/** Users of the application: all, or those who administer it */
	users: '' | 'all' | 'admin';
	/** A word of the name of a product bought (a camp, a course) */
	bought: string;
}

export const emptyCriteria: AudienceCriteria = {
	years: [],
	categories: [],
	membership: [],
	licence: [],
	membershipTaken: null,
	licenceTaken: null,
	groups: [],
	users: '',
	bought: ''
};

const STATES: StandingState[] = ['CURRENT', 'UPCOMING', 'EXPIRED', 'NONE'];
const CATEGORIES = Object.keys(categoryLabels) as MemberCategory[];

const numbers = (value: unknown) =>
	Array.isArray(value)
		? value.map(Number).filter((n) => Number.isInteger(n) && n > 1999 && n < 2200)
		: [];
const taken = (value: unknown) => {
	const v = value as { year?: unknown; taken?: unknown } | null;
	const year = Number(v?.year);
	return v && Number.isInteger(year) && year > 1999 ? { year, taken: Boolean(v.taken) } : null;
};

/** Reads criteria stored as text; anything unknown is dropped, so that an old audience never breaks */
export function parseCriteria(json: string): AudienceCriteria {
	let raw: Record<string, unknown> = {};
	try {
		raw = JSON.parse(json) as Record<string, unknown>;
	} catch {
		// An unreadable audience matches nobody once emptied below
	}
	const pick = <T extends string>(value: unknown, allowed: T[]) =>
		Array.isArray(value) ? value.filter((v): v is T => allowed.includes(v as T)) : [];
	return {
		years: numbers(raw.years),
		categories: pick(raw.categories, CATEGORIES),
		membership: pick(raw.membership, STATES),
		licence: pick(raw.licence, STATES),
		membershipTaken: taken(raw.membershipTaken),
		licenceTaken: taken(raw.licenceTaken),
		groups: numbers(Array.isArray(raw.groups) ? raw.groups.map((g) => Number(g) + 2000) : []).map(
			(g) => g - 2000
		),
		users: raw.users === 'all' || raw.users === 'admin' ? raw.users : '',
		bought: typeof raw.bought === 'string' ? raw.bought.trim().slice(0, 100) : ''
	};
}

export const isEmptyCriteria = (c: AudienceCriteria) =>
	!c.years.length &&
	!c.categories.length &&
	!c.membership.length &&
	!c.licence.length &&
	!c.membershipTaken &&
	!c.licenceTaken &&
	!c.groups.length &&
	!c.users &&
	!c.bought;

/** Whether the criteria ask for something about the people of the register (not only users or groups) */
export const asksAboutPeople = (c: AudienceCriteria) =>
	Boolean(
		c.years.length ||
		c.categories.length ||
		c.membership.length ||
		c.licence.length ||
		c.membershipTaken ||
		c.licenceTaken ||
		c.bought
	);

export interface PersonFacts {
	structure: boolean;
	benefactor: boolean;
	titles: Title[];
	orders: { year: number; productName: string }[];
	groupIds: number[];
}

const fold = (text: string) =>
	text
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toLowerCase();

export function matchesCriteria(
	person: PersonFacts,
	c: AudienceCriteria,
	context: { date: string; rules: ValidityRules }
): boolean {
	const years = c.years.length ? c.years : [Number(context.date.slice(0, 4))];
	const input = {
		structure: person.structure,
		benefactor: person.benefactor,
		titles: person.titles,
		orderYears: person.orders.map((o) => o.year)
	};
	if (c.categories.length) {
		const found = years.flatMap((year) => categoriesIn(input, year));
		if (!c.categories.some((category) => found.includes(category))) return false;
	} else if (c.years.length) {
		const present =
			person.titles.some((t) => c.years.includes(t.year)) ||
			person.orders.some((o) => c.years.includes(o.year));
		if (!present) return false;
	}
	if (c.membership.length || c.licence.length) {
		const state = standings(person.titles, context.date, context.rules);
		if (c.membership.length && !c.membership.includes(state.membership.state)) return false;
		if (c.licence.length && !c.licence.includes(state.licence.state)) return false;
	}
	for (const [rule, nature] of [
		[c.membershipTaken, 'MEMBERSHIP'],
		[c.licenceTaken, 'LICENCE']
	] as const) {
		if (!rule) continue;
		const has = person.titles.some((t) => t.nature === nature && t.year === rule.year);
		if (has !== rule.taken) return false;
	}
	if (c.groups.length && !c.groups.some((g) => person.groupIds.includes(g))) return false;
	if (c.bought) {
		const word = fold(c.bought);
		const inYears = (year: number) => !c.years.length || c.years.includes(year);
		if (!person.orders.some((o) => inYears(o.year) && fold(o.productName).includes(word)))
			return false;
	}
	return true;
}

const feminine: Record<StandingState, string> = {
	CURRENT: 'à jour',
	UPCOMING: 'à venir',
	EXPIRED: 'expirée',
	NONE: 'aucune'
};

/** The criteria in a sentence, for the lists */
export function describeCriteria(c: AudienceCriteria, groupNames: Record<number, string> = {}) {
	const parts: string[] = [];
	if (c.years.length) parts.push(`année ${c.years.join(', ')}`);
	if (c.categories.length)
		parts.push(c.categories.map((x) => categoryLabels[x].toLowerCase()).join(' ou '));
	if (c.membership.length)
		parts.push(`cotisation ${c.membership.map((s) => feminine[s]).join(' ou ')}`);
	if (c.licence.length) parts.push(`licence ${c.licence.map((s) => feminine[s]).join(' ou ')}`);
	if (c.membershipTaken)
		parts.push(`cotisation ${c.membershipTaken.year} : ${c.membershipTaken.taken ? 'oui' : 'non'}`);
	if (c.licenceTaken)
		parts.push(`licence ${c.licenceTaken.year} : ${c.licenceTaken.taken ? 'oui' : 'non'}`);
	if (c.groups.length) parts.push(`groupe ${c.groups.map((g) => groupNames[g] ?? g).join(', ')}`);
	if (c.users)
		parts.push(
			c.users === 'admin' ? 'utilisateurs administrateurs' : 'utilisateurs de l’application'
		);
	if (c.bought) parts.push(`a acheté « ${c.bought} »`);
	return parts.length ? parts.join(' · ') : 'Tout le monde';
}

/** The audiences made for every year available, by name and criteria */
export function predefinedAudiences(years: number[]) {
	const list: { name: string; criteria: AudienceCriteria }[] = [];
	for (const year of years) {
		list.push(
			{
				name: `Adhérents navigants à l’année ${year}`,
				criteria: { ...emptyCriteria, years: [year], categories: ['ANNUAL'] }
			},
			{
				name: `Adhérents navigants saisonniers ${year}`,
				criteria: { ...emptyCriteria, years: [year], categories: ['SEASONAL'] }
			},
			{
				name: `Non adhérents ${year}`,
				criteria: { ...emptyCriteria, years: [year], categories: ['NON_MEMBER'] }
			}
		);
	}
	list.push(
		{
			name: 'Bienfaiteurs·rices',
			criteria: { ...emptyCriteria, categories: ['BENEFACTOR'], years: [] }
		},
		{ name: 'Utilisateurs de l’application', criteria: { ...emptyCriteria, users: 'all' } },
		{ name: 'Administrateurs de l’application', criteria: { ...emptyCriteria, users: 'admin' } }
	);
	return list;
}
