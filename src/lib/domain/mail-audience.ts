import { period, standing, type Title, type ValidityRule, type ValidityRules } from './members';

/** Years that move with the calendar; a fixed year is written as its number */
export type RelativeYear = 'current' | 'previous' | 'previous2' | 'previous3';

/** A state asked of a membership or a licence on the day of the sending */
export type TitleState = 'CURRENT' | 'UPCOMING' | 'EXPIRED';
export type PersonTrait = 'INDIVIDUAL' | 'STRUCTURE' | 'BENEFACTOR';

/** Within a rule, an empty list asks nothing and the values of a list are alternatives */
export interface TitleRuleCriterion {
	kind: 'membership' | 'licence';
	has: boolean;
	/** Names of the titles as imported, without their year */
	types: string[];
	years: string[];
	states: TitleState[];
}
export interface PurchaseCriterion {
	kind: 'purchase';
	has: boolean;
	types: string[];
	/** A word of the name of the product */
	product: string;
	years: string[];
}
export interface PersonCriterion {
	kind: 'person';
	has: boolean;
	traits: PersonTrait[];
}
export interface GroupCriterion {
	kind: 'group';
	has: boolean;
	groups: number[];
}
export interface UserCriterion {
	kind: 'user';
	has: boolean;
	users: 'all' | 'admin';
}
export type Criterion =
	TitleRuleCriterion | PurchaseCriterion | PersonCriterion | GroupCriterion | UserCriterion;
export type CriterionKind = Criterion['kind'];

export const criterionLabels: Record<CriterionKind, string> = {
	membership: 'Cotisation',
	licence: 'Licence',
	purchase: 'Achat',
	person: 'Personne',
	group: 'Liste de diffusion',
	user: 'Utilisateur de l’application'
};

/** The two answers of each criterion: it holds, or it does not */
export const answerLabels: Record<CriterionKind, [yes: string, no: string]> = {
	membership: ['A une cotisation', 'N’a pas de cotisation'],
	licence: ['A une licence', 'N’a pas de licence'],
	purchase: ['A acheté', 'N’a pas acheté'],
	person: ['Est', 'N’est pas'],
	group: ['Est dans la liste', 'N’est pas dans la liste'],
	user: ['Est', 'N’est pas']
};

export const stateLabels: Record<TitleState, string> = {
	CURRENT: 'À jour',
	UPCOMING: 'À venir',
	EXPIRED: 'Expirée'
};
export const traitLabels: Record<PersonTrait, string> = {
	INDIVIDUAL: 'Particulier',
	STRUCTURE: 'Structure',
	BENEFACTOR: 'Bienfaiteur·rice'
};
export const userLabels: Record<UserCriterion['users'], string> = {
	all: 'Utilisateur',
	admin: 'Administrateur'
};

const relativeOffsets: Record<RelativeYear, number[]> = {
	current: [0],
	previous: [-1],
	previous2: [-2, -1],
	previous3: [-3, -2, -1]
};
const relativeLabels: Record<RelativeYear, string> = {
	current: 'année en cours',
	previous: 'année précédente',
	previous2: '2 années précédentes',
	previous3: '3 années précédentes'
};
const isRelative = (value: string): value is RelativeYear => Object.hasOwn(relativeOffsets, value);

const KINDS = Object.keys(criterionLabels) as CriterionKind[];
const STATES = Object.keys(stateLabels) as TitleState[];
const TRAITS = Object.keys(traitLabels) as PersonTrait[];

export function emptyCriterion(kind: CriterionKind): Criterion {
	switch (kind) {
		case 'membership':
		case 'licence':
			return { kind, has: true, types: [], years: [], states: [] };
		case 'purchase':
			return { kind, has: true, types: [], product: '', years: [] };
		case 'person':
			return { kind, has: true, traits: [] };
		case 'group':
			return { kind, has: true, groups: [] };
		case 'user':
			return { kind, has: true, users: 'all' };
	}
}

const fold = (text: string) =>
	text
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toLowerCase();

/** « Carte membre annuelle 2026 » and « carte membre annuelle 2027 » are one type: the year is a criterion of its own */
export const typeName = (title: string) =>
	title
		.replace(/(^|\D)(?:19|20)\d{2}(?!\d)/g, '$1')
		.replace(/\s+/g, ' ')
		.replace(/^[\s–-]+|[\s–-]+$/g, '') || title.trim();
export const typeKey = (title: string) => fold(typeName(title));

/** The different types of a list of titles, once each, in alphabetical order */
export function distinctTypes(titles: string[]) {
	const found = new Map<string, string>();
	for (const title of titles) {
		const key = typeKey(title);
		if (key && !found.has(key)) found.set(key, typeName(title));
	}
	return [...found.values()].sort((a, b) => a.localeCompare(b, 'fr'));
}

/** A type as people read it: some tools export codes such as « bon_cadeau » */
export const readableType = (type: string) => {
	const text = type.replaceAll('_', ' ').trim();
	return text.charAt(0).toUpperCase() + text.slice(1);
};

/** The year in progress for a title: a season that ends the next year began the year before */
export function currentYear(date: string, rule?: ValidityRule) {
	const year = Number(date.slice(0, 4));
	return rule?.endNextYear && date < period(year, rule).from ? year - 1 : year;
}

export type CurrentYears = Record<'membership' | 'licence' | 'purchase', number>;
export const currentYears = (date: string, rules: ValidityRules): CurrentYears => ({
	membership: currentYear(date, rules.membership),
	licence: currentYear(date, rules.licence),
	purchase: currentYear(date)
});

export const resolveYears = (years: string[], current: number) => [
	...new Set(
		years.flatMap((y) => (isRelative(y) ? relativeOffsets[y].map((o) => current + o) : [Number(y)]))
	)
];

export function yearLabel(value: string, current: number) {
	if (!isRelative(value)) return value;
	const years = resolveYears([value], current);
	const shown = years.length > 1 ? `${years[0]} à ${years.at(-1)}` : String(years[0]);
	return `${relativeLabels[value]} (${shown})`;
}

export const yearOptions = (available: number[], current: number): [string, string][] =>
	[...Object.keys(relativeOffsets), ...available.map(String)].map((value) => {
		const label = yearLabel(value, current);
		return [value, label.charAt(0).toUpperCase() + label.slice(1)];
	});

/** What is missing in a criterion, or null when it can be used */
export function criterionProblem(c: Criterion): string | null {
	if (c.kind === 'person' && !c.traits.length)
		return 'Critère « Personne » : cochez au moins une valeur.';
	if (c.kind === 'group' && !c.groups.length)
		return 'Critère « Liste de diffusion » : cochez au moins une liste.';
	return null;
}

const texts = (value: unknown) =>
	Array.isArray(value) ? value.map((v) => String(v).trim().slice(0, 200)).filter(Boolean) : [];
const isYear = (value: string) => isRelative(value) || /^(19|20|21)\d{2}$/.test(value);

/**
 * One criterion from loose values (stored text or a form). Null when any part is unknown: dropping it
 * would silently write to more people than asked.
 */
export function readCriterion(value: unknown): Criterion | null {
	if (typeof value !== 'object' || value === null) return null;
	const raw = value as Record<string, unknown>;
	const kind = KINDS.find((k) => k === raw.kind);
	if (!kind || typeof raw.has !== 'boolean') return null;
	const has = raw.has;
	const years = texts(raw.years);
	if (!years.every(isYear)) return null;
	let result: Criterion;
	switch (kind) {
		case 'membership':
		case 'licence': {
			const states = texts(raw.states) as TitleState[];
			if (!states.every((s) => STATES.includes(s))) return null;
			result = { kind, has, types: texts(raw.types), years, states };
			break;
		}
		case 'purchase':
			result = {
				kind,
				has,
				types: texts(raw.types),
				product: typeof raw.product === 'string' ? raw.product.trim().slice(0, 100) : '',
				years
			};
			break;
		case 'person': {
			const traits = texts(raw.traits) as PersonTrait[];
			if (!traits.every((t) => TRAITS.includes(t))) return null;
			result = { kind, has, traits };
			break;
		}
		case 'group': {
			const groups = texts(raw.groups).map(Number);
			if (!groups.every((g) => Number.isInteger(g) && g > 0)) return null;
			result = { kind, has, groups };
			break;
		}
		case 'user':
			if (raw.users !== 'all' && raw.users !== 'admin') return null;
			result = { kind, has, users: raw.users };
	}
	return result;
}

/** The types of membership known under each former category */
export type TypesByCategory = Record<'ANNUAL' | 'SEASONAL', string[]>;

/**
 * Reads the criteria of an audience. Null when they cannot be read, or not translated from the former
 * format: such an audience matches nobody until someone edits it.
 */
export function parseCriteria(json: string, former?: TypesByCategory): Criterion[] | null {
	let raw: unknown;
	try {
		raw = JSON.parse(json);
	} catch {
		return null;
	}
	if (Array.isArray(raw)) {
		const criteria = raw.map(readCriterion);
		return criteria.every((c) => c !== null && !criterionProblem(c))
			? (criteria as Criterion[])
			: null;
	}
	return typeof raw === 'object' && raw !== null
		? fromFormer(raw as Record<string, unknown>, former ?? { ANNUAL: [], SEASONAL: [] })
		: null;
}

/** Up to 0.1.41 an audience was one object with fixed fields and hard-coded categories */
function fromFormer(raw: Record<string, unknown>, types: TypesByCategory): Criterion[] | null {
	const years = texts(raw.years);
	const categories = texts(raw.categories);
	const bought = typeof raw.bought === 'string' ? raw.bought.trim() : '';
	const result: unknown[] = [];

	if (categories.length) {
		const during = years.length ? years : ['current'];
		const only = (...names: string[]) => categories.every((c) => names.includes(c));
		if (only('ANNUAL', 'SEASONAL')) {
			const wanted = categories.map((c) => types[c as 'ANNUAL' | 'SEASONAL']);
			if (wanted.some((list) => !list.length)) return null;
			result.push({ kind: 'membership', has: true, types: wanted.flat(), years: during });
		} else if (only('BENEFACTOR', 'STRUCTURE')) {
			result.push({ kind: 'person', has: true, traits: categories });
		} else if (only('NON_MEMBER') && during.length === 1) {
			result.push(
				{ kind: 'purchase', has: true, years: during },
				{ kind: 'membership', has: false, years: during }
			);
		} else return null;
	} else if (years.length && !bought) return null;

	for (const kind of ['membership', 'licence'] as const) {
		const states = texts(raw[kind]);
		if (states.includes('NONE')) {
			const others = STATES.filter((s) => !states.includes(s));
			// Every state accepted: nothing is asked
			if (others.length)
				result.push({
					kind,
					has: false,
					states: others.length === STATES.length ? [] : others
				});
		} else if (states.length) result.push({ kind, has: true, states });
		const taken = raw[`${kind}Taken`] as { year?: unknown; taken?: unknown } | null | undefined;
		if (taken) result.push({ kind, has: Boolean(taken.taken), years: [String(taken.year)] });
	}
	const groups = texts(raw.groups);
	if (groups.length) result.push({ kind: 'group', has: true, groups });
	if (bought) result.push({ kind: 'purchase', has: true, product: bought, years });
	if (raw.users) {
		// Users used to be added to the people, which criteria that must all hold cannot say
		if (result.length) return null;
		result.push({ kind: 'user', has: true, users: raw.users });
	}
	const criteria = result.map(readCriterion);
	return criteria.every((c) => c !== null) ? (criteria as Criterion[]) : null;
}

/** Only about users of the application: they are taken from the accounts, not from the register */
export const onlyUsers = (criteria: Criterion[]) =>
	criteria.length > 0 && criteria.every((c) => c.kind === 'user' && c.has);

/** Whoever is not in the register is only reached by a rule that names one of their lists */
export const reachesLists = (criteria: Criterion[]) =>
	criteria.some((c) => c.kind === 'group' && c.has);

export interface PersonFacts {
	structure: boolean;
	benefactor: boolean;
	titles: (Title & { name: string })[];
	orders: { year: number; productName: string; productType: string }[];
	groupIds: number[];
	/** Whether the address of the person is that of an account */
	user: '' | 'user' | 'admin';
}

function holds(person: PersonFacts, c: Criterion, date: string, rules: ValidityRules): boolean {
	switch (c.kind) {
		case 'membership':
		case 'licence': {
			const nature = c.kind === 'membership' ? 'MEMBERSHIP' : 'LICENCE';
			const keys = c.types.map(typeKey);
			const titles = person.titles.filter(
				(t) => t.nature === nature && (!keys.length || keys.includes(typeKey(t.name)))
			);
			const years = resolveYears(c.years, currentYear(date, rules[c.kind]));
			if (!titles.some((t) => !years.length || years.includes(t.year))) return false;
			if (!c.states.length) return true;
			// Judged on every year: a title of last year is not « expired » for someone who has renewed
			const { state } = standing(
				titles.map((t) => t.year),
				date,
				rules[c.kind]
			);
			return state !== 'NONE' && c.states.includes(state);
		}
		case 'purchase': {
			const keys = c.types.map(fold);
			const word = fold(c.product);
			const years = resolveYears(c.years, currentYear(date));
			return person.orders.some(
				(o) =>
					(!years.length || years.includes(o.year)) &&
					(!keys.length || keys.includes(fold(o.productType))) &&
					fold(o.productName).includes(word)
			);
		}
		case 'person':
			return c.traits.some((trait) =>
				trait === 'BENEFACTOR'
					? person.benefactor
					: trait === 'STRUCTURE'
						? person.structure
						: !person.structure
			);
		case 'group':
			return c.groups.some((g) => person.groupIds.includes(g));
		case 'user':
			return c.users === 'admin' ? person.user === 'admin' : person.user !== '';
	}
}

/** Every criterion must hold; none at all is everyone */
export const matchesCriteria = (
	person: PersonFacts,
	criteria: Criterion[],
	{ date, rules }: { date: string; rules: ValidityRules }
) => criteria.every((c) => holds(person, c, date, rules) === c.has);

/** The criteria in a sentence, for the lists */
export function describeCriteria(
	criteria: Criterion[] | null,
	current: CurrentYears,
	groupNames: Record<number, string> = {}
) {
	if (!criteria) return 'Règle à refaire : elle ne désigne personne pour l’instant';
	if (!criteria.length) return 'Tout le monde';
	const either = (values: string[]) => values.join(' ou ');
	return criteria
		.map((c) => {
			const parts = [answerLabels[c.kind][c.has ? 0 : 1].toLowerCase()];
			switch (c.kind) {
				case 'membership':
				case 'licence':
					if (c.types.length) parts.push(`« ${either(c.types)} »`);
					if (c.states.length)
						parts.push(either(c.states.map((s) => stateLabels[s].toLowerCase())));
					break;
				case 'purchase':
					if (c.types.length) parts.push(`« ${either(c.types.map(readableType))} »`);
					if (c.product) parts.push(`un produit « ${c.product} »`);
					if (!c.types.length && !c.product) parts.push(c.has ? 'un produit' : 'de produit');
					break;
				case 'person':
					parts.push(either(c.traits.map((t) => traitLabels[t].toLowerCase())));
					break;
				case 'group':
					parts.push(`« ${either(c.groups.map((g) => groupNames[g] ?? 'liste supprimée'))} »`);
					break;
				case 'user':
					parts.push(`${userLabels[c.users].toLowerCase()} de l’application`);
			}
			if ('years' in c && c.years.length)
				parts.push(`— ${either(c.years.map((y) => yearLabel(y, current[c.kind])))}`);
			return parts.join(' ');
		})
		.join(' · ');
}
