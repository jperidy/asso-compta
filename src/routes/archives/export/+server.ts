import { toCsv } from '#lib/domain/csv';
import { archiveKinds, type ArchiveKind } from '#lib/domain/archives';
import { toDecimalString } from '#lib/domain/money';
import { searchArchives } from '#lib/server/services/archives';

export const GET = async ({ url }) => {
	const rows = await searchArchives({
		q: url.searchParams.get('q') ?? '',
		kind: url.searchParams.get('nature') ?? '',
		year: url.searchParams.get('annee') ?? ''
	});
	const csv = toCsv(
		['Date', 'Nature', 'Libellé', 'Tiers', 'Catégorie', 'Compte', 'Référence', 'Note', 'Montant'],
		rows.map((r) => [
			r.date,
			archiveKinds[r.kind as ArchiveKind] ?? r.kind,
			r.label,
			r.party,
			r.category,
			r.account,
			r.reference,
			r.note,
			toDecimalString(r.amountCents)
		])
	);
	return new Response(csv, {
		headers: {
			'content-type': 'text/csv; charset=utf-8',
			'content-disposition': 'attachment; filename="archives.csv"'
		}
	});
};
