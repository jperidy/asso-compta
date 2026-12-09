import { rankLines } from '#lib/domain/bank';
import { today } from '#lib/domain/dates';
import { matchesText } from '#lib/domain/search';
import { agreementOr404 } from '#lib/server/agreement-page';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, id, parse } from '#lib/server/forms';
import { freeLines, linkTransaction, unlinkTransaction } from '#lib/server/services/agreements';

export const load = async ({ params, url }) => {
	const agreement = await agreementOr404(params.id);
	const search = url.searchParams.get('recherche') ?? '';
	const lines = (await freeLines(agreement.incoming)).filter(
		(line) =>
			!search ||
			matchesText(search, line.label) ||
			(Math.abs(line.amountCents) / 100).toFixed(2).includes(search.trim().replace(',', '.'))
	);
	const reference =
		agreement.instalments[0]?.dueDate || agreement.startDate || agreement.signedDate || today();
	const ranked = rankLines(
		{
			name: agreement.contact?.name ?? '',
			refs: agreement.reference ? [agreement.reference] : [],
			date: reference
		},
		lines
	);
	const planned = new Set(agreement.instalments.map((i) => i.amountCents));
	return {
		agreement,
		search,
		lines: ranked.slice(0, 40).map((line) => ({
			id: line.id,
			date: line.date,
			label: line.label,
			amountCents: line.amountCents,
			named: line.named,
			cited: line.cited,
			planned: planned.has(Math.abs(line.amountCents))
		}))
	};
};

export const actions = {
	link: action(async (data, { params, cookies }) => {
		const { line } = parse({ line: id }, data);
		await linkTransaction(Number(params.id), line);
		redirectWith(
			cookies,
			cameFrom(data, `/conventions/${params.id}`),
			'Opération rattachée à la convention.'
		);
	}),
	unlink: action(async (data, { params, cookies }) => {
		const { line } = parse({ line: id }, data);
		await unlinkTransaction(line);
		redirectWith(cookies, cameFrom(data, `/conventions/${params.id}`), 'Opération détachée.');
	})
};
