import { randomBytes } from 'node:crypto';
import { matchesText } from '#lib/domain/search';
import { formatProblem, normalizeEmail } from '#lib/domain/mail-address';
import {
	categoriesIn,
	checkRule,
	isoBirthDate,
	ouiresaClassRules,
	personKey,
	standings,
	yearsOf,
	type ClassRule,
	type MemberCategory,
	type StandingState,
	type TitleCategory,
	type TitleNature,
	type ValidityRule,
	type ValidityRules
} from '#lib/domain/members';
import {
	parseOuiresaClients,
	parseOuiresaOrders,
	parseOuiresaTitles,
	planImport,
	type ImportPlan,
	type PersonData
} from '#lib/domain/members-import';
import { parseFillerWords } from '#lib/domain/mail-address';
import { today } from '#lib/domain/dates';
import { currentActor } from '../actor';
import { db, type Tx } from '../db';
import { BusinessError } from '../errors';
import type { Person } from '../generated/prisma/client';
import { recordActivity } from './activity';
import { ensureAddress, inheritUnsubscription } from './mail-address';

type Client = Tx | ReturnType<typeof db>;

const ruleFrom = (o: Record<string, unknown>, prefix: 'membership' | 'licence'): ValidityRule => ({
	startMonth: o[`${prefix}StartMonth`] as number,
	startDay: o[`${prefix}StartDay`] as number,
	endMonth: o[`${prefix}EndMonth`] as number,
	endDay: o[`${prefix}EndDay`] as number,
	endNextYear: o[`${prefix}EndNextYear`] as boolean,
	graceDays: o[`${prefix}GraceDays`] as number
});

export async function validityRules(client: Client = db()): Promise<ValidityRules> {
	const org = await client.organization.findUniqueOrThrow({ where: { id: 1 } });
	return { membership: ruleFrom(org, 'membership'), licence: ruleFrom(org, 'licence') };
}

export async function saveValidityRules(rules: ValidityRules) {
	for (const [label, rule] of [
		['de la cotisation', rules.membership],
		['de la licence', rules.licence]
	] as const) {
		const problem = checkRule(rule);
		if (problem) throw new BusinessError(`Validité ${label} : ${problem}`);
	}
	const data: Record<string, number | boolean> = {};
	for (const prefix of ['membership', 'licence'] as const) {
		const r = rules[prefix];
		data[`${prefix}StartMonth`] = r.startMonth;
		data[`${prefix}StartDay`] = r.startDay;
		data[`${prefix}EndMonth`] = r.endMonth;
		data[`${prefix}EndDay`] = r.endDay;
		data[`${prefix}EndNextYear`] = r.endNextYear;
		data[`${prefix}GraceDays`] = r.graceDays;
	}
	await db().$transaction(async (tx) => {
		await tx.organization.update({ where: { id: 1 }, data });
		await recordActivity(tx, {
			action: 'Règle de validité modifiée',
			entityType: 'Organization',
			entityId: 1
		});
	});
}

export async function titleRules(client: Client = db()): Promise<ClassRule[]> {
	const rows = await client.titleRule.findMany({ orderBy: { position: 'asc' } });
	return rows.map((r) => ({
		typePattern: r.typePattern,
		titlePattern: r.titlePattern,
		nature: r.nature,
		category: r.category
	}));
}

export async function saveTitleRules(rules: ClassRule[]) {
	await db().$transaction(async (tx) => {
		await tx.titleRule.deleteMany();
		await tx.titleRule.createMany({ data: rules.map((r, position) => ({ ...r, position })) });
		await recordActivity(tx, {
			action: 'Règles de classement des titres modifiées',
			entityType: 'TitleRule'
		});
	});
}

const NATURES: TitleNature[] = ['MEMBERSHIP', 'LICENCE', 'OTHER'];
export const isNature = (value: string): value is TitleNature =>
	(NATURES as string[]).includes(value);
export const isTitleCategory = (value: string): value is TitleCategory =>
	value === 'ANNUAL' || value === 'SEASONAL';

const personInclude = { titles: true, orders: true, household: true, payer: true } as const;
type PersonFull = Person & {
	titles: { year: number; nature: TitleNature; category: TitleCategory | null }[];
	orders: { year: number }[];
	payer: Person | null;
};

/** The address a message to this person goes to: their own, else that of who pays */
export const addressOf = (
	person: Pick<Person, 'email'> & { payer?: Pick<Person, 'email'> | null }
) => person.email || person.payer?.email || '';

export interface PeopleFilter {
	q: string;
	year: number | null;
	category: MemberCategory | '';
	membership: StandingState | '';
	licence: StandingState | '';
	date: string;
	household: number | null;
}

const toCategoryInput = (p: PersonFull) => ({
	structure: p.kind === 'ORGANISATION',
	benefactor: p.benefactor,
	titles: p.titles,
	orderYears: p.orders.map((o) => o.year)
});

export async function listPeople(filter: PeopleFilter) {
	const [people, rules] = await Promise.all([
		db().person.findMany({
			where: { active: true, householdId: filter.household ?? undefined },
			include: personInclude,
			orderBy: [{ lastName: 'asc' }, { organisationName: 'asc' }, { firstName: 'asc' }]
		}),
		validityRules()
	]);
	const year = filter.year ?? Number(filter.date.slice(0, 4));
	const addresses = new Map(
		(
			await db().mailAddress.findMany({
				where: { email: { in: [...new Set(people.map((p) => addressOf(p)).filter(Boolean))] } }
			})
		).map((a) => [a.email, a])
	);
	const rows = people
		.map((person) => {
			const input = toCategoryInput(person);
			const state = standings(person.titles, filter.date, rules);
			const address = addressOf(person);
			return {
				person,
				categories: categoriesIn(input, year),
				years: yearsOf(input),
				membership: state.membership,
				licence: state.licence,
				address,
				addressRow: addresses.get(address)
			};
		})
		.filter((row) => {
			if (filter.year && !row.years.includes(filter.year)) return false;
			if (filter.category && !row.categories.includes(filter.category)) return false;
			if (filter.membership && row.membership.state !== filter.membership) return false;
			if (filter.licence && row.licence.state !== filter.licence) return false;
			const p = row.person;
			return matchesText(
				filter.q,
				p.lastName,
				p.firstName,
				p.organisationName,
				p.email,
				p.city,
				row.address
			);
		});
	const counters = {
		total: rows.length,
		membershipCurrent: rows.filter((r) => r.membership.state === 'CURRENT').length,
		membershipExpired: rows.filter((r) => r.membership.state === 'EXPIRED').length,
		licenceMissing: rows.filter(
			(r) =>
				r.categories.some((c) => c === 'ANNUAL' || c === 'SEASONAL') &&
				!['CURRENT', 'UPCOMING'].includes(r.licence.state)
		).length,
		withoutAddress: rows.filter((r) => !r.address).length
	};
	return { rows, counters, year, rules };
}

export async function availableYears() {
	const [titles, orders] = await Promise.all([
		db().subscription.findMany({ distinct: ['year'], select: { year: true } }),
		db().personOrder.findMany({ distinct: ['year'], select: { year: true } })
	]);
	return [...new Set([...titles, ...orders].map((r) => r.year))].sort((a, b) => b - a);
}

export async function getPerson(id: number) {
	const person = await db().person.findUnique({
		where: { id },
		include: {
			titles: { orderBy: [{ year: 'desc' }, { id: 'asc' }] },
			orders: { orderBy: { orderedAt: 'desc' } },
			household: {
				include: {
					persons: { select: { id: true, firstName: true, lastName: true, organisationName: true } }
				}
			},
			payer: true,
			payees: { select: { id: true, firstName: true, lastName: true } },
			groups: { include: { group: true } }
		}
	});
	if (!person) throw new BusinessError('Cette personne n’existe pas.');
	const rules = await validityRules();
	const date = today();
	const input = {
		structure: person.kind === 'ORGANISATION',
		benefactor: person.benefactor,
		titles: person.titles,
		orderYears: person.orders.map((o) => o.year)
	};
	const address = addressOf(person);
	const addressRow = address
		? await db().mailAddress.findUnique({ where: { email: address } })
		: null;
	return {
		person,
		date,
		rules,
		state: standings(person.titles, date, rules),
		categoriesByYear: yearsOf(input).map((year) => ({
			year,
			categories: categoriesIn(input, year)
		})),
		address,
		addressRow
	};
}

export const displayName = (
	p: Pick<Person, 'kind' | 'lastName' | 'firstName' | 'organisationName'>
) => (p.kind === 'ORGANISATION' ? p.organisationName : `${p.firstName} ${p.lastName}`.trim());

export interface PersonInput {
	kind: 'INDIVIDUAL' | 'ORGANISATION';
	organisationType: string;
	organisationName: string;
	lastName: string;
	firstName: string;
	birthDate: string;
	email: string;
	mobile: string;
	phone: string;
	address: string;
	zipCode: string;
	city: string;
	country: string;
	passportNumber: string;
	note: string;
}

const EDITABLE = [
	'organisationType',
	'organisationName',
	'lastName',
	'firstName',
	'birthDate',
	'email',
	'mobile',
	'phone',
	'address',
	'zipCode',
	'city',
	'country',
	'passportNumber',
	'note'
] as const;

const keyOf = (p: PersonInput | PersonData) =>
	personKey(
		p.kind === 'ORGANISATION' ? p.organisationName : `${p.lastName} ${p.firstName}`,
		p.kind === 'ORGANISATION' ? '' : p.birthDate
	);

function cleaned(input: PersonInput): PersonInput {
	const email = normalizeEmail(input.email);
	if (email) {
		const problem = formatProblem(email);
		if (problem) throw new BusinessError(`Adresse e-mail : ${problem}`);
	}
	const birthDate = input.birthDate.trim() ? isoBirthDate(input.birthDate) : '';
	if (input.birthDate.trim() && !birthDate)
		throw new BusinessError('La date de naissance n’est pas valide.');
	const organisation = input.kind === 'ORGANISATION';
	if (organisation && !input.organisationName.trim())
		throw new BusinessError('Indiquez le nom de la structure.');
	if (!organisation && !input.lastName.trim() && !input.firstName.trim()) {
		throw new BusinessError('Indiquez le nom ou le prénom.');
	}
	const trimmed = Object.fromEntries(EDITABLE.map((f) => [f, String(input[f]).trim()])) as Record<
		(typeof EDITABLE)[number],
		string
	>;
	return {
		...trimmed,
		kind: input.kind,
		email,
		birthDate: organisation ? '' : birthDate,
		lastName: organisation ? '' : trimmed.lastName,
		firstName: organisation ? '' : trimmed.firstName,
		organisationName: organisation ? trimmed.organisationName : '',
		organisationType: organisation ? trimmed.organisationType : ''
	};
}

export async function savePerson(raw: PersonInput, id?: number) {
	const input = cleaned(raw);
	const matchKey = keyOf(input);
	return db().$transaction(async (tx) => {
		const same = await tx.person.findUnique({ where: { matchKey } });
		if (same && same.id !== id) {
			throw new BusinessError('Cette personne existe déjà (même nom et même date de naissance).');
		}
		if (!id) {
			const created = await tx.person.create({ data: { ...input, matchKey, source: 'MANUAL' } });
			if (input.email) await ensureAddress(input.email, tx);
			await recordActivity(tx, {
				action: 'Personne ajoutée',
				entityType: 'Person',
				entityId: created.id,
				detail: displayName(created)
			});
			return created;
		}
		const before = await tx.person.findUniqueOrThrow({ where: { id } });
		const changed = EDITABLE.filter((f) => before[f] !== input[f]);
		const edited = new Set((before.editedFields || '').split(',').filter(Boolean));
		for (const field of changed) edited.add(field);
		const updated = await tx.person.update({
			where: { id },
			data: { ...input, matchKey, editedFields: [...edited].join(',') }
		});
		if (before.email !== input.email) {
			if (before.email && input.email) await inheritUnsubscription(before.email, input.email, tx);
			if (input.email) await ensureAddress(input.email, tx);
		}
		await recordActivity(tx, {
			action: 'Personne modifiée',
			entityType: 'Person',
			entityId: id,
			detail: displayName(updated)
		});
		return updated;
	});
}

export async function setBenefactor(id: number, benefactor: boolean) {
	await db().$transaction(async (tx) => {
		await tx.person.update({ where: { id }, data: { benefactor } });
		await recordActivity(tx, {
			action: benefactor ? 'Marque bienfaiteur·rice posée' : 'Marque bienfaiteur·rice retirée',
			entityType: 'Person',
			entityId: id
		});
	});
}

export async function setPersonActive(id: number, active: boolean) {
	await db().person.update({ where: { id }, data: { active } });
}

export interface TitleInput {
	year: number;
	nature: TitleNature;
	category: TitleCategory | null;
	sourceTitle: string;
	purchasedAt: string;
	amountCents: number;
}

export async function addManualTitle(personId: number, input: TitleInput) {
	if (!Number.isInteger(input.year) || input.year < 2000 || input.year > 2100) {
		throw new BusinessError('L’année n’est pas valide.');
	}
	if (input.nature === 'MEMBERSHIP' && !input.category) {
		throw new BusinessError('Choisissez la catégorie de cette cotisation.');
	}
	const label = input.sourceTitle.trim() || (input.nature === 'LICENCE' ? 'Licence' : 'Cotisation');
	await db().$transaction(async (tx) => {
		const created = await tx.subscription.create({
			data: {
				personId,
				year: input.year,
				sourceType: 'Saisi à la main',
				sourceTitle: label,
				nature: input.nature,
				category: input.nature === 'MEMBERSHIP' ? input.category : null,
				purchasedAt: input.purchasedAt,
				amountCents: input.amountCents,
				dedupeKey: `m:${randomBytes(8).toString('hex')}`,
				manual: true
			}
		});
		await recordActivity(tx, {
			action: 'Titre ajouté à la main',
			entityType: 'Person',
			entityId: personId,
			detail: `${label} ${input.year}`
		});
		return created;
	});
}

export async function removeManualTitle(id: number) {
	const title = await db().subscription.findUnique({ where: { id } });
	if (!title) throw new BusinessError('Ce titre n’existe pas.');
	if (!title.manual) throw new BusinessError('Un titre venu d’un import ne se supprime pas ici.');
	await db().$transaction(async (tx) => {
		await tx.subscription.delete({ where: { id } });
		await recordActivity(tx, {
			action: 'Titre saisi à la main supprimé',
			entityType: 'Person',
			entityId: title.personId,
			detail: `${title.sourceTitle} ${title.year}`
		});
	});
	return title.personId;
}

export const listHouseholds = () =>
	db().household.findMany({
		orderBy: { name: 'asc' },
		include: {
			persons: {
				select: { id: true, firstName: true, lastName: true, organisationName: true, kind: true }
			}
		}
	});

/** Gathers people in a household, created when `householdId` is absent */
export async function gatherHousehold(personIds: number[], name: string, householdId?: number) {
	const ids = [...new Set(personIds)];
	if (!ids.length) throw new BusinessError('Choisissez au moins une personne.');
	return db().$transaction(async (tx) => {
		let id = householdId;
		if (!id) {
			if (!name.trim()) throw new BusinessError('Donnez un nom au foyer.');
			id = (await tx.household.create({ data: { name: name.trim() } })).id;
		}
		await tx.person.updateMany({ where: { id: { in: ids } }, data: { householdId: id } });
		await recordActivity(tx, { action: 'Foyer composé', entityType: 'Household', entityId: id });
		return id;
	});
}

export async function renameHousehold(id: number, name: string) {
	if (!name.trim()) throw new BusinessError('Donnez un nom au foyer.');
	await db().household.update({ where: { id }, data: { name: name.trim() } });
}

/** Takes a person out of their household; an emptied household disappears */
export async function leaveHousehold(personId: number) {
	await db().$transaction(async (tx) => {
		const person = await tx.person.findUniqueOrThrow({ where: { id: personId } });
		await tx.person.update({ where: { id: personId }, data: { householdId: null } });
		if (
			person.householdId &&
			!(await tx.person.count({ where: { householdId: person.householdId } }))
		) {
			await tx.household.delete({ where: { id: person.householdId } });
		}
	});
}

// ---------------------------------------------------------------- import

export interface ImportFiles {
	clients?: string;
	titles?: string;
	orders?: string;
}

export type Decisions = Record<string, { nature: TitleNature; category: TitleCategory | null }>;

async function plan(
	files: ImportFiles,
	decisions: Decisions,
	client: Client
): Promise<{ plan: ImportPlan; rules: ClassRule[] }> {
	const stored = await titleRules(client);
	const rules = stored.length ? stored : ouiresaClassRules;
	const [persons, titles, orders, org] = await Promise.all([
		client.person.findMany({ select: { matchKey: true } }),
		client.subscription.findMany({
			select: { dedupeKey: true, person: { select: { matchKey: true } } }
		}),
		client.personOrder.findMany({
			select: { reference: true, productName: true, person: { select: { matchKey: true } } }
		}),
		client.organization.findUniqueOrThrow({ where: { id: 1 } })
	]);
	let parsed;
	try {
		parsed = {
			clients: files.clients ? parseOuiresaClients(files.clients) : undefined,
			titles: files.titles ? parseOuiresaTitles(files.titles) : undefined,
			orders: files.orders ? parseOuiresaOrders(files.orders) : undefined
		};
	} catch (error) {
		throw new BusinessError((error as Error).message);
	}
	if (!parsed.clients && !parsed.titles && !parsed.orders) {
		throw new BusinessError('Choisissez au moins un fichier.');
	}
	return {
		rules,
		plan: planImport({
			...parsed,
			existing: {
				personKeys: new Set(persons.map((p) => p.matchKey)),
				titleKeys: new Set(titles.map((t) => `${t.person.matchKey}#${t.dedupeKey}`)),
				orderKeys: new Set(
					orders.map((o) => `${o.person.matchKey}#${o.reference}#${o.productName}`)
				)
			},
			rules,
			decisions,
			fillerWords: parseFillerWords(org.mailFillerWords)
		})
	};
}

/** What an import would do, without writing anything */
export const previewImport = (files: ImportFiles, decisions: Decisions = {}) =>
	plan(files, decisions, db());

export async function applyImport(files: ImportFiles, decisions: Decisions, fileNames: string[]) {
	return db().$transaction(
		async (tx) => {
			const { plan: p, rules } = await plan(files, decisions, tx);
			if (p.toClassify.length) {
				throw new BusinessError('Classez d’abord les titres inconnus (liste « À classer »).');
			}
			// The first import keeps the rules it used; answers given to unknown titles become rules
			const existingRules = await tx.titleRule.count();
			const newRules: ClassRule[] = [
				...(existingRules ? [] : rules),
				...Object.entries(decisions).map(([key, value]) => {
					const [typePattern = '', titlePattern = ''] = key.split('|');
					return { typePattern, titlePattern, nature: value.nature, category: value.category };
				})
			];
			if (newRules.length) {
				await tx.titleRule.createMany({
					data: newRules.map((r, i) => ({ ...r, position: existingRules + i }))
				});
			}
			const batch = await tx.importBatch.create({
				data: {
					system: 'OuiRésa',
					kind: 'MEMBERS',
					fileNames: fileNames.join(', ').slice(0, 900),
					documentCount: p.persons.filter((x) => x.isNew).length,
					paymentCount: p.titles.filter((x) => x.isNew).length,
					totalCents: 0
				}
			});
			const ids = new Map<string, number>();
			let updated = 0;
			const known = new Map(
				(
					await tx.person.findMany({ where: { matchKey: { in: p.persons.map((x) => x.key) } } })
				).map((person) => [person.matchKey, person])
			);
			for (const planned of p.persons) {
				const found = known.get(planned.key);
				if (!found) {
					const created = await tx.person.create({
						data: { ...planned.data, matchKey: planned.key, source: 'OUIRESA' }
					});
					ids.set(planned.key, created.id);
					if (created.email) await ensureAddress(created.email, tx);
					continue;
				}
				ids.set(planned.key, found.id);
				const edited = new Set((found.editedFields || '').split(',').filter(Boolean));
				const data: Record<string, string> = {};
				for (const field of EDITABLE) {
					const value = planned.data[field];
					if (!value || edited.has(field) || value === found[field]) continue;
					data[field] = value;
				}
				if (Object.keys(data).length) {
					await tx.person.update({ where: { id: found.id }, data });
					updated++;
					if (data.email) {
						if (found.email) await inheritUnsubscription(found.email, data.email, tx);
						await ensureAddress(data.email, tx);
					}
				}
			}
			for (const planned of p.persons) {
				if (!planned.payerKey) continue;
				const payerId = ids.get(planned.payerKey);
				if (payerId) {
					await tx.person.updateMany({
						where: { id: ids.get(planned.key)!, payerId: null },
						data: { payerId }
					});
				}
			}
			for (const t of p.titles.filter((x) => x.isNew)) {
				const { personKey: key, isNew, ...rest } = t;
				void isNew;
				await tx.subscription.create({
					data: { ...rest, personId: ids.get(key)!, batchId: batch.id }
				});
			}
			for (const o of p.orders.filter((x) => x.isNew)) {
				const { personKey: key, isNew, ...rest } = o;
				void isNew;
				await tx.personOrder.create({
					data: { ...rest, personId: ids.get(key)!, batchId: batch.id }
				});
			}
			const summary = {
				persons: p.persons.filter((x) => x.isNew).length,
				updated,
				titles: p.titles.filter((x) => x.isNew).length,
				orders: p.orders.filter((x) => x.isNew).length
			};
			await recordActivity(tx, {
				action: 'Import des adhérents',
				entityType: 'ImportBatch',
				entityId: batch.id,
				detail: `${summary.persons} personnes, ${summary.titles} titres, ${summary.orders} achats`
			});
			return summary;
			// A full OuiRésa export holds thousands of rows: Prisma's 5 s default would cut it short
		},
		{ timeout: 300_000 }
	);
}

export const lastMemberImport = () =>
	db().importBatch.findFirst({ where: { kind: 'MEMBERS' }, orderBy: { id: 'desc' } });

export const actorLabel = () => currentActor()?.name ?? '';
