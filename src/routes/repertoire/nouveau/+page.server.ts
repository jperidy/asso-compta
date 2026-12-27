import { fail } from '@sveltejs/kit';
import { sameSiret, similarNames } from '#lib/domain/contact-names';
import { readBilling, readContact, wantsBilling } from '#lib/server/contact-form';
import { db } from '#lib/server/db';
import { filledBy } from '#lib/server/directory-page';
import { BusinessError } from '#lib/server/errors';
import { redirectWith } from '#lib/server/flash';
import { action, values } from '#lib/server/forms';
import { readPerson } from '#lib/server/member-form';
import { listCategories, saveContact } from '#lib/server/services/directory';
import { displayName, savePerson } from '#lib/server/services/members';

export const load = async ({ locals }) => {
	const scope = filledBy(locals.user);
	return { scope, categories: scope.partners ? await listCategories('EXPENSE') : [] };
};

/** An organisation used in the expenses or the invoices is an invoicing record; everyone else is in the register */
async function create(data: FormData, scope: { people: boolean; partners: boolean }) {
	const billing = scope.partners && wantsBilling(data);
	const organisation = data.get('kind') === 'ORGANISATION';
	if (billing && (organisation || !scope.people)) {
		data.set(
			'name',
			organisation
				? String(data.get('organisationName') ?? '')
				: `${data.get('firstName') ?? ''} ${data.get('lastName') ?? ''}`
		);
		if (!String(data.get('name')).trim()) throw new BusinessError('Indiquez le nom du contact.');
		data.set('phone', String(data.get('phone') || data.get('mobile') || ''));
		data.set('notes', String(data.get('note') ?? ''));
		const contact = await saveContact(readContact(data));
		return { href: `/contacts/${contact.id}`, name: contact.name };
	}
	if (!scope.people) throw new BusinessError('Cochez au moins un usage : client ou fournisseur.');
	const input = readPerson(data);
	const details = billing ? { ...readBilling(data), name: displayName(input) } : null;
	const person = await savePerson(input, undefined, details ?? undefined);
	return { href: `/adherents/${person.id}`, name: displayName(person) };
}

/** Someone already there under this name, however written, or with this SIRET */
async function twinOf(data: FormData, scope: { people: boolean; partners: boolean }) {
	const name = (
		data.get('kind') === 'ORGANISATION'
			? String(data.get('organisationName') ?? '')
			: `${data.get('firstName') ?? ''} ${data.get('lastName') ?? ''}`
	).trim();
	const [records, people] = await Promise.all([
		scope.partners ? db().contact.findMany({ where: { persons: { none: {} } } }) : [],
		scope.people
			? db().person.findMany({ where: { active: true }, include: { contact: true } })
			: []
	]);
	const known = [
		...people.map((p) => ({
			href: `/adherents/${p.id}`,
			name: displayName(p),
			siret: (scope.partners && p.contact?.siret) || ''
		})),
		...records.map((c) => ({ href: `/contacts/${c.id}`, name: c.name, siret: c.siret }))
	];
	const siret = String(data.get('siret') ?? '');
	return known.find((c) => similarNames(c.name, name) || sameSiret(c.siret, siret));
}

export const actions = {
	default: action(async (data, { cookies, locals }) => {
		const scope = filledBy(locals.user);
		const twin = data.get('confirm') ? undefined : await twinOf(data, scope);
		if (twin)
			return fail(409, {
				message: `« ${twin.name} » existe déjà.`,
				errors: {} as Record<string, string>,
				values: values(data),
				twin: { href: twin.href, name: twin.name }
			});
		const { href, name } = await create(data, scope);
		if (data.get('again')) {
			redirectWith(cookies, '/repertoire/nouveau', `Contact « ${name} » enregistré. Un autre ?`);
		}
		redirectWith(cookies, href, 'Contact enregistré.');
	})
};
