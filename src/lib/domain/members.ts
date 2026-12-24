import { addDays } from './dates';

export type TitleNature = 'MEMBERSHIP' | 'LICENCE' | 'OTHER';
export type TitleCategory = 'ANNUAL' | 'SEASONAL';
export type MemberCategory = 'ANNUAL' | 'SEASONAL' | 'BENEFACTOR' | 'STRUCTURE' | 'NON_MEMBER';

export const natureLabels: Record<TitleNature, string> = {
	MEMBERSHIP: 'Cotisation',
	LICENCE: 'Licence',
	OTHER: 'Autre'
};

export const categoryLabels: Record<MemberCategory, string> = {
	ANNUAL: 'Adhérent navigant à l’année',
	SEASONAL: 'Adhérent navigant saisonnier',
	BENEFACTOR: 'Bienfaiteur·rice',
	STRUCTURE: 'Structure',
	NON_MEMBER: 'Client non adhérent'
};

/** The categories a membership title may carry; the others come from elsewhere */
export const titleCategories: MemberCategory[] = ['ANNUAL', 'SEASONAL'];

/** When the title of a year is valid; one rule for memberships and one for licences */
export interface ValidityRule {
	startMonth: number;
	startDay: number;
	endMonth: number;
	endDay: number;
	/** The period ends in the year after the title's year (a season from September to August) */
	endNextYear: boolean;
	/** Days after the end during which a title still counts */
	graceDays: number;
}

export const defaultRule: ValidityRule = {
	startMonth: 1,
	startDay: 1,
	endMonth: 12,
	endDay: 31,
	endNextYear: false,
	graceDays: 0
};

export interface ValidityRules {
	membership: ValidityRule;
	licence: ValidityRule;
}

export const defaultRules: ValidityRules = { membership: defaultRule, licence: defaultRule };

const daysIn = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();
const iso = (year: number, month: number, day: number) =>
	`${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(
		Math.min(day, daysIn(year, month))
	).padStart(2, '0')}`;

/** The first and last day a title of this year is valid; a 29 February falls back to the end of February */
export function period(year: number, rule: ValidityRule) {
	return {
		from: iso(year, rule.startMonth, rule.startDay),
		to: iso(year + (rule.endNextYear ? 1 : 0), rule.endMonth, rule.endDay)
	};
}

export type StandingState = 'CURRENT' | 'UPCOMING' | 'EXPIRED' | 'NONE';

export interface Standing {
	state: StandingState;
	/** Start of the period shown: the current one, the next one, or the last one */
	from?: string;
	until?: string;
}

export const standingLabels: Record<StandingState, string> = {
	CURRENT: 'À jour',
	UPCOMING: 'À venir',
	EXPIRED: 'Expiré',
	NONE: 'Aucun'
};

/** Where a person stands for one kind of title on a day, from the years of the titles they hold */
export function standing(years: number[], date: string, rule: ValidityRule): Standing {
	if (!years.length) return { state: 'NONE' };
	const periods = [...new Set(years)].map((year) => {
		const { from, to } = period(year, rule);
		return { from, to, last: addDays(to, rule.graceDays) };
	});
	const current = periods.filter((p) => p.from <= date && date <= p.last);
	if (current.length) {
		const latest = current.reduce((a, b) => (b.to > a.to ? b : a));
		return { state: 'CURRENT', from: latest.from, until: latest.to };
	}
	const upcoming = periods
		.filter((p) => p.from > date)
		.sort((a, b) => a.from.localeCompare(b.from));
	if (upcoming.length)
		return { state: 'UPCOMING', from: upcoming[0]!.from, until: upcoming[0]!.to };
	const last = periods.reduce((a, b) => (b.to > a.to ? b : a));
	return { state: 'EXPIRED', from: last.from, until: last.to };
}

/** The sentence under the settings: what a title of a given year means with this rule */
export const describeRule = (year: number, rule: ValidityRule) => {
	const { from, to } = period(year, rule);
	const fr = (date: string) => date.split('-').reverse().join('/');
	return `Un titre de l’année ${year} est valable du ${fr(from)} au ${fr(to)}${
		rule.graceDays ? `, plus ${rule.graceDays} jour${rule.graceDays > 1 ? 's' : ''} de délai` : ''
	}.`;
};

export function checkRule(rule: ValidityRule) {
	const inRange = (month: number, day: number) =>
		Number.isInteger(month) &&
		month >= 1 &&
		month <= 12 &&
		Number.isInteger(day) &&
		day >= 1 &&
		day <= 31;
	if (!inRange(rule.startMonth, rule.startDay) || !inRange(rule.endMonth, rule.endDay)) {
		return 'Le jour et le mois doivent être valides.';
	}
	if (!Number.isInteger(rule.graceDays) || rule.graceDays < 0 || rule.graceDays > 366) {
		return 'Le délai doit être de 0 à 366 jours.';
	}
	const { from, to } = period(2001, rule);
	if (to < from) return 'La période doit finir après son début.';
	return null;
}

export interface Title {
	year: number;
	nature: TitleNature;
	category: TitleCategory | null;
}

/** What each kind of title says on a day */
export function standings(titles: Title[], date: string, rules: ValidityRules) {
	const years = (nature: TitleNature) =>
		titles.filter((t) => t.nature === nature).map((t) => t.year);
	return {
		membership: standing(years('MEMBERSHIP'), date, rules.membership),
		licence: standing(years('LICENCE'), date, rules.licence)
	};
}

export interface CategoryInput {
	structure: boolean;
	benefactor: boolean;
	titles: Title[];
	/** Years in which the person took part in an order */
	orderYears: number[];
}

/**
 * The categories of a person for one year. Annual wins over seasonal; the benefactor mark and the
 * structure come on top; a client without a membership that year is a non-member.
 */
export function categoriesIn(person: CategoryInput, year: number): MemberCategory[] {
	const found: MemberCategory[] = [];
	const memberships = person.titles.filter((t) => t.year === year && t.nature === 'MEMBERSHIP');
	if (memberships.some((t) => t.category === 'ANNUAL')) found.push('ANNUAL');
	else if (memberships.some((t) => t.category === 'SEASONAL')) found.push('SEASONAL');
	if (person.benefactor) found.push('BENEFACTOR');
	if (person.structure) found.push('STRUCTURE');
	if (!memberships.length && person.orderYears.includes(year)) found.push('NON_MEMBER');
	return found;
}

/** The years a person appears in: those of their titles and of their orders */
export const yearsOf = (person: Pick<CategoryInput, 'titles' | 'orderYears'>) =>
	[...new Set([...person.titles.map((t) => t.year), ...person.orderYears])].sort((a, b) => b - a);

export interface ClassRule {
	typePattern: string;
	titlePattern: string;
	nature: TitleNature;
	category: TitleCategory | null;
}

const fold = (text: string) =>
	text
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toLowerCase();

/** The rules for the titles OuiRésa sells at this centre; every association writes its own */
export const ouiresaClassRules: ClassRule[] = [
	{ typePattern: 'cotisation', titlePattern: 'annuel', nature: 'MEMBERSHIP', category: 'ANNUAL' },
	{
		typePattern: 'cotisation',
		titlePattern: 'estival',
		nature: 'MEMBERSHIP',
		category: 'SEASONAL'
	},
	{ typePattern: 'passeport', titlePattern: '', nature: 'LICENCE', category: null },
	{ typePattern: 'licence', titlePattern: '', nature: 'LICENCE', category: null }
];

/** The first rule whose patterns are both contained in the type and the title (accents and case ignored) */
export function classify(type: string, title: string, rules: ClassRule[]) {
	const t = fold(type);
	const l = fold(title);
	return rules.find(
		(rule) => t.includes(fold(rule.typePattern)) && l.includes(fold(rule.titlePattern))
	);
}

/** A product of an order that is a title in disguise: its type is one a rule reads (« cotisation », « licence »…) */
export const isTitleProduct = (type: string, name: string, rules: ClassRule[]) =>
	Boolean(classify(type, name, rules)) ||
	rules.some((rule) => rule.typePattern && fold(type).includes(fold(rule.typePattern)));

/** Words of a name, without accents or case, apostrophes and hyphens as spaces */
export const nameWords = (...parts: string[]) =>
	fold(parts.join(' '))
		.replace(/[’'`\-.,]/g, ' ')
		.split(/\s+/)
		.filter(Boolean);

/**
 * The key that finds a person again: the words of the name sorted, so that « MARTIN Alice » and
 * « Alice Martin » match, and the birth date. Never the e-mail address, which families share.
 */
export const personKey = (name: string, birthDate: string) =>
	`${nameWords(name).sort().join(' ').slice(0, 240)}|${birthDate}`;

/** `jj/mm/aaaa` or `aaaa-mm-jj` as `aaaa-mm-jj`; empty when it is neither */
export function isoBirthDate(value: string) {
	const v = value.trim();
	const fr = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(v);
	const iso = fr ? `${fr[3]}-${fr[2]}-${fr[1]}` : /^\d{4}-\d{2}-\d{2}/.exec(v)?.[0];
	if (!iso) return '';
	const date = new Date(`${iso}T00:00:00Z`);
	return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(iso) ? iso : '';
}

/** Age in whole years on a day; undefined without a birth date */
export function ageOn(birthDate: string, date: string) {
	if (!birthDate) return undefined;
	const years = Number(date.slice(0, 4)) - Number(birthDate.slice(0, 4));
	return date.slice(5) < birthDate.slice(5) ? years - 1 : years;
}

const fr = (date: string) => date.split('-').reverse().join('/');

/** The state in words, with the date it rests on */
export function standingText(s: Standing, none = 'Aucun') {
	if (s.state === 'CURRENT') return `À jour jusqu’au ${fr(s.until!)}`;
	if (s.state === 'UPCOMING') return `Valable dès le ${fr(s.from!)}`;
	if (s.state === 'EXPIRED') return `Expiré depuis le ${fr(s.until!)}`;
	return none;
}

export const standingTone = (state: StandingState) =>
	state === 'CURRENT'
		? 'good'
		: state === 'EXPIRED'
			? 'bad'
			: state === 'UPCOMING'
				? 'info'
				: 'neutral';

export const categoryList = Object.keys(categoryLabels) as MemberCategory[];
