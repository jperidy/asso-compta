import { error } from '@sveltejs/kit';
import { contactRoles } from '#lib/domain/contact-roles';
import { db } from './db';

export async function contactOr404(id: string) {
	const contact = await db().contact.findUnique({
		where: { id: Number(id) },
		include: { persons: { select: { id: true, active: true } } }
	});
	if (!contact) error(404, 'Contact introuvable.');
	return contact;
}

/** What an invoicing record tells: its roles, its latest expenses and sales */
export async function billingOf(contactId: number) {
	const where = { contactId };
	const [contact, counts, fundingAgreements] = await Promise.all([
		db().contact.findUniqueOrThrow({
			where: { id: contactId },
			include: {
				defaultCategory: true,
				purchases: { orderBy: { invoiceDate: 'desc' }, take: 50 },
				sales: { orderBy: { issueDate: 'desc' }, take: 50 }
			}
		}),
		Promise.all([
			db().purchase.count({ where }),
			db().salesDocument.count({ where }),
			db().membership.count({ where }),
			db().funder.count({ where }),
			db().loan.count({ where })
		]),
		db().agreement.count({ where: { ...where, incoming: true, cancelledAt: null } })
	]);
	const [purchases, sales, memberships, funders, loans] = counts;
	return {
		roles: contactRoles({
			kind: contact.kind,
			active: contact.active,
			purchases,
			sales,
			memberships,
			fundingAgreements,
			funders,
			loans
		}),
		category: contact.defaultCategory?.label ?? '',
		purchases: contact.purchases,
		sales: contact.sales
	};
}
