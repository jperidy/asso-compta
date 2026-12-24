import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { db } from '#lib/server/db';
import { redirectWith } from '#lib/server/flash';
import { action, parse, text } from '#lib/server/forms';
import { displayName, gatherHousehold, listHouseholds } from '#lib/server/services/members';

export const load = async ({ params }) => {
	const person = await db().person.findUnique({ where: { id: Number(params.id) } });
	if (!person) error(404, 'Cette personne n’existe pas.');
	// Likely relatives: same family name, same address, or who pays for them
	const all = await db().person.findMany({
		where: { active: true, id: { not: person.id } },
		orderBy: { firstName: 'asc' }
	});
	const email = person.email;
	const likely = all.filter(
		(o) =>
			(person.lastName && o.lastName === person.lastName) ||
			(email && o.email === email) ||
			o.payerId === person.id ||
			person.payerId === o.id
	);
	return {
		person: {
			id: person.id,
			name: displayName(person),
			lastName: person.lastName,
			householdId: person.householdId
		},
		likely: likely.map((o) => ({ id: o.id, name: displayName(o), householdId: o.householdId })),
		households: (await listHouseholds()).map((h) => ({ id: h.id, name: h.name }))
	};
};

export const actions = {
	default: action(async (data, { cookies, params }) => {
		const input = parse({ name: text, household: z.string().default('') }, data);
		const others = data.getAll('with').map(Number).filter(Number.isInteger);
		await gatherHousehold(
			[Number(params.id), ...others],
			input.name,
			input.household ? Number(input.household) : undefined
		);
		redirectWith(cookies, `/adherents/${params.id}`, 'Foyer enregistré.');
	})
};
