import { parseCsv } from './csv';
import { parseHundredths } from './money';
import { assess, normalizeEmail, sharedByStrangers } from './mail-address';
import {
	classify,
	isTitleProduct,
	isoBirthDate,
	nameWords,
	personKey,
	type ClassRule,
	type TitleCategory,
	type TitleNature
} from './members';

export type { TitleCategory };

export interface PersonData {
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

export const emptyPerson: PersonData = {
	kind: 'INDIVIDUAL',
	organisationType: '',
	organisationName: '',
	lastName: '',
	firstName: '',
	birthDate: '',
	email: '',
	mobile: '',
	phone: '',
	address: '',
	zipCode: '',
	city: '',
	country: '',
	passportNumber: '',
	note: ''
};

export interface ParsedTitle {
	line: number;
	/** First and last name in one cell, as OuiRésa gives them */
	name: string;
	birthDate: string;
	email: string;
	phone: string;
	address: string;
	zipCode: string;
	city: string;
	year: number;
	type: string;
	title: string;
	number: string;
	amountCents: number;
	payer: string;
	purchasedAt: string;
	orderRef: string;
}

export interface Party {
	lastName: string;
	firstName: string;
	birthDate: string;
	email: string;
	phone: string;
	address: string;
	zipCode: string;
	city: string;
	country: string;
}

export interface ParsedOrder {
	line: number;
	reference: string;
	orderedAt: string;
	year: number;
	productName: string;
	productType: string;
	startDate: string;
	client: Party;
	participant: Party | null;
}

export interface ParsedFile<T> {
	records: T[];
	excluded: { line: number; reason: string }[];
}

function table(content: string, required: string[], what: string) {
	const [header = [], ...rows] = parseCsv(content);
	const names = header.map((name) => name.trim());
	const missing = required.filter((name) => !names.includes(name));
	if (missing.length) {
		throw new Error(
			`Le fichier « ${what} » n’a pas les colonnes attendues (manquantes : ${missing.join(', ')}). Le format de l’export a-t-il changé ?`
		);
	}
	const get = (cells: string[], name: string) => {
		const index = names.indexOf(name);
		return index < 0 ? '' : (cells[index] ?? '').trim();
	};
	return { rows, get };
}

const yearOf = (value: string) => {
	const iso = /^(\d{4})-\d{2}-\d{2}/.exec(value)?.[1];
	const fr = /^\d{2}\/\d{2}\/(\d{4})/.exec(value)?.[1];
	return Number(iso ?? fr ?? 0);
};
const isoDay = (value: string) => {
	const iso = /^(\d{4}-\d{2}-\d{2})/.exec(value)?.[1];
	const fr = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(value);
	return iso ?? (fr ? `${fr[3]}-${fr[2]}-${fr[1]}` : '');
};

/** The list of clients (Clients > Liste des clients) */
export function parseOuiresaClients(content: string): ParsedFile<PersonData & { line: number }> {
	const { rows, get } = table(
		content,
		['Type', 'Nom', 'Prénom', 'Date de naissance', 'Email'],
		'liste des clients'
	);
	const records: (PersonData & { line: number })[] = [];
	const excluded: { line: number; reason: string }[] = [];
	rows.forEach((cells, index) => {
		const line = index + 2;
		const organisation = /morale/i.test(get(cells, 'Type'));
		const lastName = get(cells, 'Nom');
		const firstName = get(cells, 'Prénom');
		const organisationName = get(cells, 'Raison sociale');
		if (organisation ? !organisationName : !lastName && !firstName) {
			excluded.push({ line, reason: 'Ligne sans nom.' });
			return;
		}
		const referent = get(cells, 'Personne référente');
		const note = [get(cells, 'Note'), referent && `Référent : ${referent}`]
			.filter(Boolean)
			.join(' · ');
		records.push({
			line,
			kind: organisation ? 'ORGANISATION' : 'INDIVIDUAL',
			organisationType: organisation ? get(cells, 'Type pers. morale') : '',
			organisationName: organisation ? organisationName : '',
			lastName: organisation ? '' : lastName,
			firstName: organisation ? '' : firstName,
			birthDate: organisation ? '' : isoBirthDate(get(cells, 'Date de naissance')),
			email: normalizeEmail(get(cells, 'Email')),
			mobile: get(cells, 'Mobile'),
			phone: get(cells, 'Téléphone'),
			address: [
				...new Set([get(cells, 'Adresse 1'), get(cells, 'Adresse 2')].filter(Boolean))
			].join(' '),
			zipCode: get(cells, 'Code postal'),
			city: get(cells, 'Ville'),
			country: get(cells, 'Pays'),
			passportNumber: get(cells, 'N° passeport voile'),
			note
		});
	});
	return { records, excluded };
}

/** The titles bought (Clients > Cotisations > Licences achetées) */
export function parseOuiresaTitles(content: string): ParsedFile<ParsedTitle> {
	const { rows, get } = table(
		content,
		['Nom', 'Email', 'Date naissance', 'Année', 'Type', 'Titre'],
		'titres achetés'
	);
	const records: ParsedTitle[] = [];
	const excluded: { line: number; reason: string }[] = [];
	rows.forEach((cells, index) => {
		const line = index + 2;
		const name = get(cells, 'Nom');
		if (!name || /^total/i.test(name)) {
			excluded.push({ line, reason: name ? 'Ligne de total.' : 'Ligne sans nom.' });
			return;
		}
		const purchasedAt = isoDay(get(cells, 'Date'));
		const year = Number(get(cells, 'Année')) || yearOf(get(cells, 'Date'));
		if (!year) {
			excluded.push({ line, reason: 'Ni année ni date d’achat.' });
			return;
		}
		records.push({
			line,
			name,
			birthDate: isoBirthDate(get(cells, 'Date naissance')),
			email: normalizeEmail(get(cells, 'Email')),
			phone: get(cells, 'Tel'),
			address: get(cells, 'Adresse'),
			zipCode: get(cells, 'Code postal'),
			city: get(cells, 'Ville'),
			year,
			type: get(cells, 'Type'),
			title: get(cells, 'Titre'),
			number: get(cells, 'Numéro'),
			amountCents: parseHundredths(get(cells, 'Montant')) ?? 0,
			payer: get(cells, 'Payeur'),
			purchasedAt,
			orderRef: get(cells, 'Ref commande')
		});
	});
	return { records, excluded };
}

/** The orders (Commandes > Exporter): who ordered, who takes part, what, when */
export function parseOuiresaOrders(content: string): ParsedFile<ParsedOrder> {
	const { rows, get } = table(
		content,
		[
			'Référence commande',
			'Date de commande',
			'Nom du client',
			'Prénom du client',
			'Nom du produit',
			'Type du produit',
			'Nom du participant',
			'Prénom du participant'
		],
		'commandes'
	);
	const party = (cells: string[], who: 'client' | 'participant'): Party => ({
		lastName: get(cells, `Nom du ${who}`),
		firstName: get(cells, `Prénom du ${who}`),
		birthDate: isoBirthDate(get(cells, `Date de naissance du ${who}`)),
		email: normalizeEmail(get(cells, `Email du ${who}`)),
		phone: get(cells, `Téléphone (1) du ${who}`),
		address: get(cells, `Adresse du ${who}`),
		zipCode: get(cells, `Code postal du ${who}`),
		city: get(cells, `Ville du ${who}`),
		country: get(cells, `Pays du ${who}`)
	});
	const records: ParsedOrder[] = [];
	const excluded: { line: number; reason: string }[] = [];
	rows.forEach((cells, index) => {
		const line = index + 2;
		const reference = get(cells, 'Référence commande');
		const orderedAt = isoDay(get(cells, 'Date de commande'));
		if (!reference || !orderedAt) {
			excluded.push({
				line,
				reason: reference ? 'Ligne sans date de commande.' : 'Ligne sans référence.'
			});
			return;
		}
		const client = party(cells, 'client');
		const participant = party(cells, 'participant');
		if (!client.lastName && !client.firstName) {
			excluded.push({ line, reason: 'Commande sans client.' });
			return;
		}
		records.push({
			line,
			reference,
			orderedAt,
			year: yearOf(orderedAt),
			productName: get(cells, 'Nom du produit'),
			productType: get(cells, 'Type du produit'),
			startDate: isoDay(get(cells, 'Date de début du produit')),
			client,
			participant: participant.lastName || participant.firstName ? participant : null
		});
	});
	return { records, excluded };
}

export interface PlannedPerson {
	key: string;
	data: PersonData;
	isNew: boolean;
	/** Key of the person who pays for this one, when they are not the same */
	payerKey?: string;
}

export interface PlannedTitle {
	personKey: string;
	year: number;
	sourceType: string;
	sourceTitle: string;
	nature: TitleNature;
	category: TitleCategory | null;
	purchasedAt: string;
	number: string;
	amountCents: number;
	payer: string;
	externalRef: string;
	dedupeKey: string;
	isNew: boolean;
}

export interface PlannedOrder {
	personKey: string;
	year: number;
	reference: string;
	orderedAt: string;
	productName: string;
	productType: string;
	startDate: string;
	isNew: boolean;
}

export interface ImportPlan {
	persons: PlannedPerson[];
	titles: PlannedTitle[];
	orders: PlannedOrder[];
	/** Titles no rule knows: each pair of type and title once, with the number of lines */
	toClassify: { type: string; title: string; count: number }[];
	toCheck: { where: string; reason: string }[];
	excluded: { where: string; reason: string }[];
	/** People per year and category of the memberships read */
	byCategory: { year: number; category: TitleCategory; people: number }[];
}

export interface PlanInput {
	clients?: ParsedFile<PersonData & { line: number }>;
	titles?: ParsedFile<ParsedTitle>;
	orders?: ParsedFile<ParsedOrder>;
	/** What the database holds already */
	existing: { personKeys: Set<string>; titleKeys: Set<string>; orderKeys: Set<string> };
	rules: ClassRule[];
	/** The answers given to the titles to classify, by `type|title` */
	decisions: Record<string, { nature: TitleNature; category: TitleCategory | null }>;
	fillerWords: string[];
}

export const decisionKey = (type: string, title: string) => `${type}|${title}`;

const dedupeOf = (t: { number: string; year: number; type: string; title: string }) =>
	t.number ? `n:${t.number}` : `p:${t.year}|${t.type.toLowerCase()}|${t.title.toLowerCase()}`;

const nameKeyOf = (key: string) => key.split('|')[0]!;

/** Reads the three files together and says what an import would write; writes nothing */
export function planImport(input: PlanInput): ImportPlan {
	const persons = new Map<string, PlannedPerson>();
	const toCheck: ImportPlan['toCheck'] = [];
	const excluded: ImportPlan['excluded'] = [];
	const byNameKey = new Map<string, Set<string>>();
	const byEmail = new Map<string, Set<string>>();

	const index = (key: string, email: string) => {
		const name = nameKeyOf(key);
		(byNameKey.get(name) ?? byNameKey.set(name, new Set()).get(name)!).add(key);
		if (email) (byEmail.get(email) ?? byEmail.set(email, new Set()).get(email)!).add(key);
	};
	for (const key of input.existing.personKeys) index(key, '');

	const addPerson = (data: PersonData, where: string, payerKey?: string) => {
		const name =
			data.kind === 'ORGANISATION' ? data.organisationName : `${data.lastName} ${data.firstName}`;
		const key = personKey(name, data.birthDate);
		const known = persons.get(key);
		if (known) {
			if (where.startsWith('Clients')) {
				toCheck.push({
					where,
					reason: 'Même nom et même date de naissance qu’un autre client : fusionnés.'
				});
			}
			// The fullest data wins; nothing already known is erased
			known.data = Object.fromEntries(
				Object.entries(known.data).map(([field, value]) => [
					field,
					value || data[field as keyof PersonData]
				])
			) as unknown as PersonData;
			if (payerKey && !known.payerKey) known.payerKey = payerKey;
			return key;
		}
		persons.set(key, { key, data, isNew: !input.existing.personKeys.has(key), payerKey });
		index(key, data.email);
		return key;
	};

	for (const client of input.clients?.records ?? []) {
		const { line, ...data } = client;
		addPerson(data, `Clients, ligne ${line}`);
		if (data.kind === 'INDIVIDUAL' && !data.birthDate) {
			toCheck.push({
				where: `Clients, ligne ${line}`,
				reason: 'Date de naissance manquante : la personne ne se retrouvera qu’à son nom.'
			});
		}
	}
	for (const item of input.clients?.excluded ?? []) {
		excluded.push({ where: `Clients, ligne ${item.line}`, reason: item.reason });
	}

	// Addresses that are filler, doubtful, or shared by strangers
	const surnamesByEmail = new Map<string, string[]>();
	for (const { data } of persons.values()) {
		if (data.email) {
			(
				surnamesByEmail.get(data.email) ?? surnamesByEmail.set(data.email, []).get(data.email)!
			).push(data.lastName || data.organisationName);
		}
	}
	for (const [email, surnames] of surnamesByEmail) {
		const verdict = assess(email, { fillerWords: input.fillerWords, surnames });
		if (verdict.quality === 'INVALID' || verdict.quality === 'SUSPECT') {
			toCheck.push({ where: `Adresse ${email}`, reason: verdict.reason });
		}
	}

	// Titles: found by name and birth date, then by name alone when the date is missing
	const resolve = (name: string, birthDate: string, email: string, where: string) => {
		const key = personKey(name, birthDate);
		if (persons.has(key) || input.existing.personKeys.has(key)) return key;
		if (!birthDate) {
			const same = [...(byNameKey.get(nameKeyOf(key)) ?? [])];
			if (same.length === 1) return same[0]!;
			if (same.length > 1) {
				toCheck.push({
					where,
					reason: 'Plusieurs personnes de ce nom et pas de date de naissance : ligne non reliée.'
				});
				return undefined;
			}
		}
		if (email) {
			const same = [...(byEmail.get(email) ?? [])].filter((k) => nameKeyOf(k) === nameKeyOf(key));
			if (same.length === 1) return same[0]!;
		}
		return undefined;
	};

	const titles: PlannedTitle[] = [];
	const unknown = new Map<string, { type: string; title: string; count: number }>();
	for (const t of input.titles?.records ?? []) {
		const where = `Titres, ligne ${t.line}`;
		const decided = input.decisions[decisionKey(t.type, t.title)];
		const rule = classify(t.type, t.title, input.rules);
		const found = decided ?? (rule && { nature: rule.nature, category: rule.category });
		if (!found) {
			const key = decisionKey(t.type, t.title);
			const entry = unknown.get(key) ?? { type: t.type, title: t.title, count: 0 };
			entry.count++;
			unknown.set(key, entry);
			continue;
		}
		let key = resolve(t.name, t.birthDate, t.email, where);
		if (!key) {
			const parts = t.name.split(/\s+/);
			// Without a client to link to, the person is created from the title: nothing is lost
			key = addPerson(
				{
					...emptyPerson,
					lastName: parts[0] ?? t.name,
					firstName: parts.slice(1).join(' '),
					birthDate: t.birthDate,
					email: t.email,
					phone: t.phone,
					address: t.address,
					zipCode: t.zipCode,
					city: t.city
				},
				where
			);
			toCheck.push({
				where,
				reason: 'Aucun client ne correspond : la personne est créée d’après le titre.'
			});
		}
		const dedupeKey = dedupeOf(t);
		titles.push({
			personKey: key,
			year: t.year,
			sourceType: t.type,
			sourceTitle: t.title,
			nature: found.nature,
			category: found.nature === 'MEMBERSHIP' ? found.category : null,
			purchasedAt: t.purchasedAt,
			number: t.number,
			amountCents: t.amountCents,
			payer: t.payer,
			externalRef: t.orderRef,
			dedupeKey,
			isNew: !input.existing.titleKeys.has(`${key}#${dedupeKey}`)
		});
	}
	for (const item of input.titles?.excluded ?? []) {
		excluded.push({ where: `Titres, ligne ${item.line}`, reason: item.reason });
	}

	// Orders: the participant is the person who practises; the client pays
	const orders: PlannedOrder[] = [];
	const asData = (p: Party): PersonData => ({
		...emptyPerson,
		lastName: p.lastName,
		firstName: p.firstName,
		birthDate: p.birthDate,
		email: p.email,
		mobile: '',
		phone: p.phone,
		address: p.address,
		zipCode: p.zipCode,
		city: p.city,
		country: p.country
	});
	const seenOrders = new Set<string>();
	for (const order of input.orders?.records ?? []) {
		const where = `Commandes, ligne ${order.line}`;
		if (isTitleProduct(order.productType, order.productName, input.rules)) {
			continue; // a membership or a licence: it comes in with the titles
		}
		const who = order.participant ?? order.client;
		const same = who === order.client;
		const clientResolved =
			resolve(
				`${order.client.lastName} ${order.client.firstName}`,
				order.client.birthDate,
				order.client.email,
				where
			) ?? addPerson(asData(order.client), where);
		const participantKey = same
			? clientResolved
			: (resolve(`${who.lastName} ${who.firstName}`, who.birthDate, who.email, where) ??
				addPerson(asData(who), where, clientResolved));
		if (
			!same &&
			persons.has(participantKey) &&
			!persons.get(participantKey)!.payerKey &&
			participantKey !== clientResolved
		) {
			persons.get(participantKey)!.payerKey = clientResolved;
		}
		if (!who.birthDate) {
			toCheck.push({ where, reason: 'Participant sans date de naissance.' });
		}
		const dedupe = `${participantKey}#${order.reference}#${order.productName}`;
		if (seenOrders.has(dedupe)) continue;
		seenOrders.add(dedupe);
		orders.push({
			personKey: participantKey,
			year: order.year,
			reference: order.reference,
			orderedAt: order.orderedAt,
			productName: order.productName,
			productType: order.productType,
			startDate: order.startDate,
			isNew: !input.existing.orderKeys.has(dedupe)
		});
	}
	for (const item of input.orders?.excluded ?? []) {
		excluded.push({ where: `Commandes, ligne ${item.line}`, reason: item.reason });
	}

	const counted = new Map<string, { year: number; category: TitleCategory; keys: Set<string> }>();
	for (const t of titles) {
		if (t.nature !== 'MEMBERSHIP' || !t.category) continue;
		const id = `${t.year}|${t.category}`;
		const entry = counted.get(id) ?? {
			year: t.year,
			category: t.category,
			keys: new Set<string>()
		};
		entry.keys.add(t.personKey);
		counted.set(id, entry);
	}
	const byCategory = [...counted.values()]
		.map(({ year, category, keys }) => ({ year, category, people: keys.size }))
		.sort((a, b) => b.year - a.year || a.category.localeCompare(b.category));

	const uniqueChecks = new Map(toCheck.map((c) => [`${c.where}|${c.reason}`, c]));
	return {
		persons: [...persons.values()],
		titles,
		orders,
		toClassify: [...unknown.values()],
		toCheck: [...uniqueChecks.values()],
		excluded,
		byCategory
	};
}
