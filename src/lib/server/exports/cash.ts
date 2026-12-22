import { toCsv } from '#lib/domain/csv';
import { toDecimalString } from '#lib/domain/money';
import { cashBook } from '../services/cash';

const natures = {
	invoice: 'Facture encaissée',
	expense: 'Dépense payée',
	income: 'Recette sans facture',
	deposit: 'Versement en banque',
	withdrawal: 'Retrait de la banque',
	pendingIn: 'Reçu, à rattacher',
	pendingOut: 'Versé, à rattacher',
	count: 'Écart de comptage',
	other: 'Autre mouvement'
} as const;

/** The cash book of a period, with the balance carried in, oldest movement first */
export async function cashCsv(from = '0000-01-01', to = '9999-12-31') {
	const { movements } = await cashBook();
	const ordered = [...movements].reverse();
	const before = ordered.filter((m) => m.date < from).at(-1);
	return toCsv(
		['Date', 'Libellé', 'Nature', 'Entrée', 'Sortie', 'Solde'],
		[
			...(from > '0000-01-01'
				? [[from, 'Solde reporté', '', '', '', toDecimalString(before?.balanceCents ?? 0)]]
				: []),
			...ordered
				.filter((m) => m.date >= from && m.date <= to)
				.map((m) => [
					m.date,
					m.label,
					natures[m.kind],
					m.cents > 0 ? toDecimalString(m.cents) : '',
					m.cents < 0 ? toDecimalString(-m.cents) : '',
					toDecimalString(m.balanceCents)
				])
		]
	);
}
