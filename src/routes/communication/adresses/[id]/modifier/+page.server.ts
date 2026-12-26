import { correctionSuggestion, listPath } from '#lib/domain/mail-address';
import { redirectWith } from '#lib/server/flash';
import { action, parse, required } from '#lib/server/forms';
import { blockReason } from '#lib/server/services/mail-address';
import { addressToCorrect, correctAddress } from '#lib/server/services/mail-campaign';

export const load = async ({ params, url }) => {
	const { address, people, account, strangers, byName } = await addressToCorrect(Number(params.id));
	return {
		email: address.email,
		reason: blockReason(address),
		suggestion: correctionSuggestion(address.email) ?? '',
		people,
		account,
		strangers,
		byName,
		list: listPath(url.searchParams.get('filtre'))
	};
};

export const actions = {
	default: action(async (data, { cookies, params, url }) => {
		const { email } = parse({ email: required }, data);
		const done = await correctAddress(Number(params.id), email);
		redirectWith(
			cookies,
			listPath(url.searchParams.get('filtre')),
			`Adresse corrigée : ${done.email}${done.people ? `, dans ${done.people} fiche${done.people > 1 ? 's' : ''}` : ''}.${done.blocked ? ` Elle ne reçoit rien pour l’instant : ${done.blocked}` : ''}`
		);
	})
};
