import { unsubscribeByKey } from '#lib/server/services/mail-address';
import { text } from '@sveltejs/kit';

// The one-click unsubscription of mail clients (RFC 8058): a POST with no page, no session.
// The secret is the key in the address.
export const POST = async ({ params }) => {
	if (params.cle === 'test') return text('Test : rien à faire.', { status: 200 });
	try {
		await unsubscribeByKey(params.cle, 'un clic (messagerie)');
	} catch {
		return text('Lien non valable.', { status: 404 });
	}
	return text('Désinscription enregistrée.', { status: 200 });
};
