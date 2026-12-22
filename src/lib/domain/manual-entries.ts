import type { Line } from './accounting';
import { toDecimalString } from './money';

export interface ManualRow {
	accountCode: string;
	debitCents: number;
	creditCents: number;
}

/** The number a person typed or picked, possibly followed by its label */
export const accountNumber = (typed: string) => /^\s*(\d{2,8})/.exec(typed)?.[1] ?? '';

export class ManualEntryError extends Error {}

/** Cash and bank balances are checked against the box and the statement: their own pages move them */
export function manualLines(rows: ManualRow[], bankAccounts: string[]): Line[] {
	const lines: Line[] = [];
	rows.forEach(({ accountCode, debitCents, creditCents }, index) => {
		const refuse = (message: string) => {
			throw new ManualEntryError(`Ligne ${index + 1} : ${message}`);
		};
		if (!accountCode && !debitCents && !creditCents) return;
		if (!accountCode) refuse('indiquez le compte.');
		if (debitCents < 0 || creditCents < 0) {
			refuse('un montant ne peut pas être négatif : mettez-le dans l’autre colonne.');
		}
		if (!debitCents === !creditCents) refuse('indiquez un montant au débit ou au crédit, un seul.');
		if (accountCode.startsWith('53')) {
			refuse('la caisse (53) se mouvemente depuis la page Espèces et chèques.');
		}
		if (accountCode.startsWith('512') || bankAccounts.includes(accountCode)) {
			refuse('la banque (512) se mouvemente depuis la page Banque.');
		}
		lines.push({ accountCode, debitCents, creditCents });
	});
	if (lines.length < 2) throw new ManualEntryError('Une écriture a au moins deux lignes.');
	const gap = lines.reduce((sum, line) => sum + line.debitCents - line.creditCents, 0);
	if (gap) {
		const side = gap > 0 ? 'crédit' : 'débit';
		throw new ManualEntryError(
			`L’écriture n’est pas équilibrée : il manque ${toDecimalString(Math.abs(gap))} € au ${side}.`
		);
	}
	return lines;
}

export interface Template {
	id: string;
	label: string;
	explanation: string;
	/** Label proposed for the entry */
	title: string;
	debit: string;
	credit: string;
	reverse: boolean;
}

export const templates: Template[] = [
	{
		id: 'charge-avance',
		label: 'Charge payée d’avance',
		explanation:
			'Une dépense de l’exercice qui concerne en partie le suivant. Au crédit, le compte de charge.',
		title: 'Charge constatée d’avance',
		debit: '486',
		credit: '',
		reverse: true
	},
	{
		id: 'facture-attendue',
		label: 'Facture pas encore reçue',
		explanation:
			'Une dépense de l’exercice dont la facture arrivera après. Au débit, le compte de charge.',
		title: 'Facture non parvenue',
		debit: '',
		credit: '408',
		reverse: true
	},
	{
		id: 'produit-avance',
		label: 'Recette encaissée d’avance',
		explanation:
			'Une recette de l’exercice qui concerne le suivant. Au débit, le compte de produit.',
		title: 'Produit constaté d’avance',
		debit: '',
		credit: '487',
		reverse: true
	},
	{
		id: 'facture-a-etablir',
		label: 'Vente pas encore facturée',
		explanation:
			'Une prestation faite pendant l’exercice, facturée après. Au crédit, le compte de produit.',
		title: 'Facture à établir',
		debit: '418',
		credit: '',
		reverse: true
	},
	{
		id: 'affectation',
		label: 'Affecter l’excédent',
		explanation:
			'Après l’assemblée générale : l’excédent passe au report à nouveau (110), ou à la réserve qu’elle a choisie.',
		title: 'Affectation du résultat',
		debit: '120',
		credit: '110',
		reverse: false
	}
];

/** Offered first in the account field, before the rest of the chart */
export const usualAccounts = [
	'486',
	'487',
	'408',
	'418',
	'421',
	'4282',
	'431',
	'437',
	'4382',
	'4386',
	'4487',
	'110',
	'119',
	'120',
	'129',
	'371'
];
