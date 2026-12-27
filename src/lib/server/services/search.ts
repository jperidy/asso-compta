import { canSee } from '#lib/domain/permissions';
import { matchesText } from '#lib/domain/search';
import { saleReference } from '#lib/domain/sales';
import { today } from '#lib/domain/dates';
import { db } from '../db';
import { listDirectory } from './directory-list';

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

/** The database collation may tell upper from lower case and accents: the match is made here, as the lists do */
const first = <T>(rows: T[], keep: (row: T) => boolean) => rows.filter(keep).slice(0, shown);

/** Looks in what the person may open only: the other applications answer nothing */
export async function searchAll(query: string, access: string): Promise<SearchGroup[]> {
	const q = query.trim();
	if (q.length < 2) return [];
	const found: SearchGroup[] = [];
	const add = (title: string, items: SearchItem[]) => {
		if (items.length) found.push({ title, items });
	};

	if (canSee(access, '/repertoire')) {
		const { rows } = await listDirectory(
			{ q, criteria: [], household: null, date: today(), view: null },
			{ people: canSee(access, '/adherents'), partners: canSee(access, '/contacts') }
		);
		add(
			'Contacts',
			rows.slice(0, shown).map((c) => ({ href: c.href, label: c.name, note: c.address }))
		);
	}
	if (canSee(access, '/depenses')) {
		const purchases = first(
			await db().purchase.findMany({ include: { contact: true }, orderBy: { id: 'desc' } }),
			(p) => matchesText(q, p.number, p.label, p.claimantName, p.contact?.name)
		);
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
		const sales = first(
			await db().salesDocument.findMany({ include: { contact: true }, orderBy: { id: 'desc' } }),
			(d) => matchesText(q, d.number, d.subject, d.contact.name)
		);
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
		const items = first(await db().equipment.findMany({ orderBy: { name: 'asc' } }), (i) =>
			matchesText(q, i.name, i.reference, i.serialNumber)
		);
		add(
			'Matériel',
			items.map((i) => ({ href: `/inventaire/${i.id}`, label: i.name, note: i.reference }))
		);
	}
	return found;
}
