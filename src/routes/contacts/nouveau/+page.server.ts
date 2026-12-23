import { findSimilar } from '#lib/domain/contact-names';
import { db } from '#lib/server/db';
import { readContact } from '#lib/server/contact-form';
import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { listCategories, saveContact } from '#lib/server/services/directory';

export const load = async () => ({ categories: await listCategories('EXPENSE') });

export const actions = {
	default: action(async (data, { cookies }) => {
		const contact = await saveContact(readContact(data));
		const similar = findSimilar(
			contact.name,
			await db().contact.findMany({ select: { name: true, siret: true } }),
			contact.siret
		);
		const warning = similar.length
			? ` Attention : « ${similar[0]!.name} » existe déjà (même nom écrit autrement ou même SIRET) : est-ce la même organisation ?`
			: '';
		if (data.get('again')) {
			redirectWith(
				cookies,
				'/contacts/nouveau',
				`Contact « ${contact.name} » enregistré.${warning} Un autre ?`
			);
		}
		redirectWith(cookies, `/contacts/${contact.id}`, `Contact enregistré.${warning}`);
	})
};
