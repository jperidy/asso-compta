import { error } from '@sveltejs/kit';
import { isAdmin } from '#lib/domain/permissions';
import {
	hundredths,
	optionalCount,
	optionalDate,
	optionalHundredths,
	optionalId,
	parse,
	required,
	text
} from './forms';
import { openAgreements } from './services/agreements';
import { getGrant, type GrantInput } from './services/grants';

export function adminOnly(user?: { access: string } | null) {
	if (!isAdmin(user)) error(403, 'Réservé aux administrateurs.');
}

export async function grantOr404(id: string) {
	const grant = await getGrant(Number(id) || 0);
	if (!grant) error(404, 'Subvention introuvable.');
	return grant;
}

export function readGrant(data: FormData): GrantInput {
	const { startDate, years, releasedUntil, ...input } = parse(
		{
			label: required,
			amountCents: hundredths,
			startDate: optionalDate,
			years: optionalCount,
			releasedBeforeCents: optionalHundredths,
			releasedUntil: optionalDate,
			agreementId: optionalId,
			notes: text
		},
		data
	);
	return {
		...input,
		startDate: startDate ?? '',
		years: years ?? 0,
		releasedUntil: releasedUntil ?? ''
	};
}

export const agreementChoices = async () =>
	(await openAgreements())
		.filter((agreement) => agreement.incoming)
		.map((agreement): [number, string] => [
			agreement.id,
			[agreement.title, agreement.contact?.name].filter(Boolean).join(' - ')
		]);
