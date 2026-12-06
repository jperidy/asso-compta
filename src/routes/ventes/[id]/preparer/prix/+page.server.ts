import { redirect } from '@sveltejs/kit';
import { canEstimateCosts } from '#lib/server/access';
import { costingData } from '#lib/server/costing-page';
import { action, optionalCount, optionalHundredths, parse } from '#lib/server/forms';
import { draftQuote, stepsState } from '#lib/server/quote-steps';
import { setDraftPricing } from '#lib/server/services/sales';

export const load = async ({ params, locals }) => {
	const sale = await draftQuote(params.id);
	return {
		sale: {
			id: sale.id,
			subject: sale.subject,
			client: sale.contact.name,
			lines: sale.lines,
			discountBasisPoints: sale.discountBasisPoints,
			participants: sale.participants,
			minParticipants: sale.minParticipants
		},
		done: stepsState(sale),
		costing: canEstimateCosts(locals.user?.role) ? await costingData(sale.id) : null
	};
};

export const actions = {
	default: action(async (data, { params }) => {
		await draftQuote(params.id);
		const { discount, participants, minParticipants } = parse(
			{ discount: optionalHundredths, participants: optionalCount, minParticipants: optionalCount },
			data
		);
		await setDraftPricing(Number(params.id), {
			discountBasisPoints: discount,
			participants,
			minParticipants
		});
		redirect(303, `/ventes/${params.id}`);
	})
};
