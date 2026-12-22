import { contactOr404 } from '#lib/server/contact-page';
import { contactRoles } from '#lib/domain/contact-roles';
import { db } from '#lib/server/db';
import { listCategories } from '#lib/server/services/directory';

export const load = async ({ params }) => {
	const contact = await contactOr404(params.id);
	const where = { contactId: contact.id };
	const [purchases, sales, memberships, fundingAgreements, funders, loans] = await Promise.all([
		db().purchase.count({ where }),
		db().salesDocument.count({ where }),
		db().membership.count({ where }),
		db().agreement.count({ where: { ...where, incoming: true, cancelledAt: null } }),
		db().funder.count({ where }),
		db().loan.count({ where })
	]);
	return {
		contact,
		roles: contactRoles({
			kind: contact.kind,
			purchases,
			sales,
			memberships,
			fundingAgreements,
			funders,
			loans
		}),
		categories: await listCategories('EXPENSE')
	};
};
