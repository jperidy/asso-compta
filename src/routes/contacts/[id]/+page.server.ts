import { contactOr404 } from '#lib/server/contact-page';
import { listCategories } from '#lib/server/services/directory';

export const load = async ({ params }) => ({
	contact: await contactOr404(params.id),
	categories: await listCategories('EXPENSE')
});
