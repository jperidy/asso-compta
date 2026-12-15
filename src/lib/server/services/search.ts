import { canSee } from '#lib/domain/permissions';
import { saleReference } from '#lib/domain/sales';
import { db } from '../db';

export interface SearchItem {
	href: string;
	label: string;
	note: string;
}

export interface SearchGroup {
	title: string;
	items: SearchItem[];
}

const shown = 8;

/** Looks in what the person may open only: the other applications answer nothing */
export async function searchAll(query: string, access: string): Promise<SearchGroup[]> {
	const q = query.trim();
	if (q.length < 2) return [];
	const found: SearchGroup[] = [];
	const add = (title: string, items: SearchItem[]) => {
		if (items.length) found.push({ title, items });
	};

	if (canSee(access, '/contacts')) {
		const contacts = await db().contact.findMany({
			where: { OR: [{ name: { contains: q } }, { email: { contains: q } }] },
			orderBy: { name: 'asc' },
			take: shown
		});
		add(
			'Contacts',
			contacts.map((c) => ({ href: `/contacts/${c.id}`, label: c.name, note: c.email }))
		);
	}
	if (canSee(access, '/depenses')) {
		const purchases = await db().purchase.findMany({
			where: {
				OR: [
					{ number: { contains: q } },
					{ label: { contains: q } },
					{ claimantName: { contains: q } },
					{ contact: { name: { contains: q } } }
				]
			},
			include: { contact: true },
			orderBy: { id: 'desc' },
			take: shown
		});
		add(
			'Dépenses',
			purchases.map((p) => ({
				href: `/depenses/${p.id}`,
				label: `${p.number} - ${p.label}`,
				note: p.contact?.name ?? p.claimantName
			}))
		);
	}
	if (canSee(access, '/ventes')) {
		const sales = await db().salesDocument.findMany({
			where: {
				OR: [
					{ number: { contains: q } },
					{ subject: { contains: q } },
					{ contact: { name: { contains: q } } }
				]
			},
			include: { contact: true },
			orderBy: { id: 'desc' },
			take: shown
		});
		add(
			'Devis et factures',
			sales.map((s) => ({
				href: `/ventes/${s.id}`,
				label: `${saleReference(s)} - ${s.subject}`,
				note: s.contact.name
			}))
		);
	}
	if (canSee(access, '/inventaire')) {
		const items = await db().equipment.findMany({
			where: {
				OR: [
					{ name: { contains: q } },
					{ reference: { contains: q } },
					{ serialNumber: { contains: q } }
				]
			},
			orderBy: { name: 'asc' },
			take: shown
		});
		add(
			'Matériel',
			items.map((i) => ({ href: `/inventaire/${i.id}`, label: i.name, note: i.reference }))
		);
	}
	return found;
}
