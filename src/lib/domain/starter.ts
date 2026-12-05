import { parseCsv, parseCsvRecords } from './csv';
import { isIsoDate } from './dates';
import { parseHundredths } from './money';
import type { ForecastMethod } from './budget';
import { roleNames, roles } from './statement';

export const starterFiles = {
	lines: ['Poste', 'Groupe', 'Rôle', 'Prévision'],
	history: ['Compte', 'Date', 'Date opération', 'Montant', 'Libellé', 'Poste'],
	rules: ['Texte', 'Poste', 'Nature', 'Montant minimum'],
	budgets: ['Année', 'Poste', 'Montant', 'Réalisé'],
	investments: [
		'Famille',
		'Désignation',
		'Nature',
		'Année',
		'Trimestre',
		'Quantité',
		'Prix unitaire',
		'Financement',
		'Durée',
		'Priorité',
		'Validé'
	]
} as const;

export type StarterKind = keyof typeof starterFiles;

/** Import order: later files refer to the budget lines of the first one */
export const starterOrder = Object.keys(starterFiles) as StarterKind[];

export function starterKind(content: string): StarterKind {
	const header = (parseCsv(content)[0] ?? []).map((name) => name.trim());
	const kind = starterOrder.find((k) => starterFiles[k].every((column) => header.includes(column)));
	if (!kind) throw new Error('Fichier non reconnu : vérifiez ses colonnes.');
	return kind;
}

function fail(row: number, what: string): never {
	throw new Error(`Ligne ${row + 2} : ${what}.`);
}

const amount = (value: string, row: number) =>
	parseHundredths(value) ?? fail(row, 'montant illisible');

const day = (value: string, row: number) =>
	isIsoDate(value) ? value : fail(row, 'date attendue au format AAAA-MM-JJ');

function integer(value: string, row: number) {
	return /^\d+$/.test(value) ? Number(value) : fail(row, 'nombre entier attendu');
}

const yes = (value: string) => value.toLocaleLowerCase('fr') === 'oui';

const methods: Record<string, ForecastMethod> = { Budget: 'BUDGET', Réalisé: 'ACTUAL' };

export function readStarter(content: string) {
	const kind = starterKind(content);
	const rows = <const Column extends string>(columns: readonly Column[]) =>
		parseCsvRecords(content, [...columns]);
	switch (kind) {
		case 'lines':
			return {
				kind,
				rows: rows(starterFiles.lines).map((r, i) => ({
					name: r.Poste || fail(i, 'poste absent'),
					section: r.Groupe,
					position: i,
					role: roleNames.find((role) => roles[role] === r['Rôle']) ?? fail(i, 'rôle inconnu'),
					method: methods[r['Prévision']] ?? ('REPLAY' as ForecastMethod)
				}))
			};
		case 'history':
			return {
				kind,
				rows: rows(starterFiles.history).map((r, i) => ({
					account: r.Compte,
					date: day(r.Date, i),
					operationDate: day(r['Date opération'] || r.Date, i),
					amountCents: amount(r.Montant, i),
					label: r['Libellé'] || 'Opération sans libellé',
					line: r.Poste
				}))
			};
		case 'rules':
			return {
				kind,
				rows: rows(starterFiles.rules).map((r, i) => ({
					pattern: r.Texte || fail(i, 'texte absent'),
					line: r.Poste,
					nature: r.Nature,
					minCents: r['Montant minimum'] ? amount(r['Montant minimum'], i) : 0
				}))
			};
		case 'budgets':
			return {
				kind,
				rows: rows(starterFiles.budgets).map((r, i) => ({
					year: integer(r['Année'], i),
					line: r.Poste,
					amountCents: r.Montant ? amount(r.Montant, i) : null,
					actualCents: r['Réalisé'] ? amount(r['Réalisé'], i) : null
				}))
			};
		case 'investments':
			return {
				kind,
				rows: rows(starterFiles.investments).map((r, i) => ({
					family: r.Famille,
					label: r['Désignation'] || fail(i, 'désignation absente'),
					isAsset: r.Nature !== 'Charge',
					year: integer(r['Année'], i),
					quarter: r.Trimestre ? integer(r.Trimestre.replace(/^T/, ''), i) : null,
					quantity: integer(r['Quantité'], i),
					unitPriceCents: amount(r['Prix unitaire'], i),
					funding: r.Financement,
					depreciationYears: r['Durée'] ? integer(r['Durée'], i) || 5 : 5,
					priority: r['Priorité'] ? integer(r['Priorité'], i) : null,
					approved: yes(r['Validé'])
				}))
			};
	}
}

export type StarterFile = ReturnType<typeof readStarter>;
