import {
	agreementKinds,
	agreementState,
	agreementStates,
	settledCents
} from '#lib/domain/agreements';
import { toCsv } from '#lib/domain/csv';
import { today } from '#lib/domain/dates';
import { toDecimalString } from '#lib/domain/money';
import { listAgreements } from '../services/agreements';

export async function agreementsCsv() {
	const now = today();
	const rows = await listAgreements();
	return toCsv(
		[
			'Titre',
			'Référence',
			'Type',
			'Organisme',
			'Sens',
			'Montant prévu',
			'Reçu ou versé',
			'Reste',
			'Signature',
			'Début',
			'Fin',
			'Compte rendu avant le',
			'État'
		],
		rows.map((a) => {
			const settled = settledCents(a.transactions);
			return [
				a.title,
				a.reference,
				agreementKinds[a.kind],
				a.contact?.name ?? '',
				a.incoming ? 'Reçu' : 'Versé',
				a.amountCents ? toDecimalString(a.amountCents) : '',
				toDecimalString(settled),
				a.amountCents ? toDecimalString(Math.max(0, a.amountCents - settled)) : '',
				a.signedDate,
				a.startDate,
				a.endDate,
				a.reportDueDate,
				agreementStates[agreementState(a, now)]
			];
		})
	);
}
