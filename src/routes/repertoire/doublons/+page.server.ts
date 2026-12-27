import { changedBy, requireBoth } from '#lib/server/directory-page';
import { redirectWith } from '#lib/server/flash';
import { action, id, parse } from '#lib/server/forms';
import { formatDate } from '#lib/domain/dates';
import { findTwins, joinBilling, joinTwins } from '#lib/server/services/contact-links';
import { addressOf, displayName } from '#lib/server/services/members';

export const load = async ({ locals }) => {
	requireBoth(changedBy(locals.user));
	const { sure, doubtful, people, contacts } = await findTwins();
	const person = new Map(people.map((p) => [p.id, p]));
	const contact = new Map(contacts.map((c) => [c.id, c]));
	const names = (contactId: number) => contact.get(contactId)!;
	return {
		sure: sure
			.map(({ contactId, personId }) => ({
				id: contactId,
				name: displayName(person.get(personId)!),
				email: names(contactId).email
			}))
			.sort((a, b) => a.name.localeCompare(b.name, 'fr')),
		doubtful: doubtful.flatMap(({ contactId, personIds }) =>
			personIds.map((personId) => {
				const p = person.get(personId)!;
				return {
					contactId,
					personId,
					contact: names(contactId).name,
					contactEmail: names(contactId).email,
					person: displayName(p),
					personEmail: addressOf(p),
					born: p.birthDate ? formatDate(p.birthDate) : '',
					city: p.city
				};
			})
		)
	};
};

export const actions = {
	all: action(async (_data, { cookies, locals }) => {
		requireBoth(changedBy(locals.user));
		const joined = await joinTwins();
		redirectWith(
			cookies,
			'/repertoire/doublons',
			`${joined} fiche${joined > 1 ? 's' : ''} réunie${joined > 1 ? 's' : ''}.`
		);
	}),
	// No redirect: the page keeps its place, and the keyboard is on the next pair
	one: action(async (data, { locals }) => {
		requireBoth(changedBy(locals.user));
		const { personId, contactId } = parse({ personId: id, contactId: id }, data);
		await joinBilling(personId, contactId);
		return { done: 'Fiches réunies.' };
	})
};
