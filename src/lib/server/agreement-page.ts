import { error } from '@sveltejs/kit';
import { getAgreement } from './services/agreements';

export async function agreementOr404(id: string) {
	const agreement = await getAgreement(Number(id));
	if (!agreement) error(404, 'Convention introuvable.');
	return agreement;
}
