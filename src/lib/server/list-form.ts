import { error } from '@sveltejs/kit';
import { BusinessError } from './errors';
import { getMailingList, type MembersInput } from './services/mail-lists';

/** What `MemberPicker` sends */
export const readListMembers = (data: FormData): MembersInput => ({
	keys: data.getAll('member').map(String),
	addresses: String(data.get('addresses') ?? '')
});

export const listOr404 = (id: string) =>
	getMailingList(Number(id)).catch((e) => {
		if (e instanceof BusinessError) error(404, e.message);
		throw e;
	});
