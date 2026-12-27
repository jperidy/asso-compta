import { redirect } from '@sveltejs/kit';
import { canSee } from '#lib/domain/permissions';
import { billingOf, contactOr404 } from '#lib/server/contact-page';
import { seenBy } from '#lib/server/directory-page';
import { listsOfContact } from '#lib/server/services/mail-lists';

export const load = async ({ params, locals }) => {
	const contact = await contactOr404(params.id);
	// One contact, one page: the register's, which shows the invoices too
	const person = contact.persons.find((p) => p.active);
	if (person && seenBy(locals.user).people) redirect(307, `/adherents/${person.id}`);
	return {
		contact,
		...(await billingOf(contact.id)),
		lists: canSee(locals.user?.access, '/communication') ? await listsOfContact(contact.id) : []
	};
};
