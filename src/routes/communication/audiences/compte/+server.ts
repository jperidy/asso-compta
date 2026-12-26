import { json } from '@sveltejs/kit';
import { readCriteria } from '#lib/server/audience-form';
import { BusinessError } from '#lib/server/errors';
import { countCriteria } from '#lib/server/services/mail-audience';

/** The number of addresses the criteria being typed designate; saves nothing */
export const POST = async ({ request }) => {
	try {
		return json(await countCriteria(readCriteria(await request.formData())));
	} catch (error) {
		if (error instanceof BusinessError) return json({ problem: error.message });
		throw error;
	}
};
