import { redirect } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, id, parse } from '#lib/server/forms';
import {
	linkTransaction,
	openAgreements,
	unlinkTransaction
} from '#lib/server/services/agreements';
import { db } from '#lib/server/db';

export const load = async ({ params }) => {
	const line = await db().bankTransaction.findUnique({
		where: { id: Number(params.id) },
		include: { agreement: true }
	});
	if (!line) redirect(303, '/banque/operations');
	const agreements = (await openAgreements()).filter((a) => a.incoming === line.amountCents > 0);
	return {
		line: {
			id: line.id,
			date: line.date,
			label: line.label,
			amountCents: line.amountCents,
			agreement: line.agreement ? { id: line.agreement.id, title: line.agreement.title } : null
		},
		agreements: agreements.map((a) => ({
			id: a.id,
			title: a.title,
			reference: a.reference,
			contact: a.contact?.name ?? ''
		}))
	};
};

export const actions = {
	link: action(async (data, { params, cookies }) => {
		const { agreement } = parse({ agreement: id }, data);
		await linkTransaction(agreement, Number(params.id));
		redirectWith(
			cookies,
			cameFrom(data, `/banque/operations/${params.id}`),
			'Opération rattachée à la convention.'
		);
	}),
	unlink: action(async (data, { params, cookies }) => {
		await unlinkTransaction(Number(params.id));
		redirectWith(cookies, cameFrom(data, `/banque/operations/${params.id}`), 'Opération détachée.');
	})
};
