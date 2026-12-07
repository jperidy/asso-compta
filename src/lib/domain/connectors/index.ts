import { convertOuiresa, ouiresaSystem, type Conversion } from './ouiresa';

export interface ConnectorFile {
	key: string;
	label: string;
	hint: string;
	required: boolean;
}

export interface Connector {
	id: string;
	label: string;
	/** Name under which sales are recorded; empty when the person gives it */
	system: string;
	/** Whether the connector is written for one tool, or is the open format any tool can follow */
	kind: 'tool' | 'format';
	description: string;
	/** Where to find the files, told to the person before asking for them */
	steps: string[];
	files: ConnectorFile[];
	convert(contents: Record<string, string>): Conversion;
}

export const standardConnector: Connector = {
	id: 'standard',
	label: 'Autre outil (format standard)',
	system: '',
	kind: 'format',
	description:
		'Vous préparez vous-même un fichier de commandes et, si possible, un fichier de paiements, avec les colonnes attendues.',
	steps: [
		'Exportez vos ventes depuis votre outil.',
		'Dans un tableur, nommez les colonnes comme indiqué sous chaque fichier, puis enregistrez en CSV.'
	],
	files: [
		{
			key: 'sales',
			label: 'Commandes (CSV)',
			hint: 'Colonnes : Commande, Date, Client, Email, Libellé, Quantité, Prix unitaire, Compte, Type, Début, Fin, Factures. Une ligne par produit.',
			required: true
		},
		{
			key: 'payments',
			label: 'Paiements (CSV, facultatif)',
			hint: 'Colonnes : Commande, Facture, Date, Mode, Détail, Montant, Référence.',
			required: false
		},
		{
			key: 'invoices',
			label: 'Factures (CSV, facultatif)',
			hint: 'Colonnes : Facture, Commande, Date, Compte, Montant (négatif pour un avoir). Sans ce fichier, chaque commande est considérée comme facturée à sa date.',
			required: false
		}
	],
	convert: (contents) => ({
		sales: contents.sales ?? '',
		payments: contents.payments ?? '',
		invoiceLines: contents.invoices ?? '',
		warnings: []
	})
};

export const ouiresaConnector: Connector = {
	id: 'ouiresa',
	label: ouiresaSystem,
	system: ouiresaSystem,
	kind: 'tool',
	description:
		'Les trois exports d’OuiRésa sont lus tels quels : commandes, produits vendus et paiements.',
	steps: [
		'Dans OuiRésa, menu Commandes > Liste des commandes : exportez toutes les commandes de la période, quel que soit leur statut.',
		'Menu Comptabilité > Journal des factures : « Réinitialiser les filtres », ouvrez « Export comptable » puis « Produits vendus détails (CSV) ».',
		'Menu Comptabilité > Journal des paiements : exportez la même période.'
	],
	files: [
		{
			key: 'orders',
			label: 'OuiRésa : export des commandes',
			hint: 'Fichier commandes_export.csv, avec une ligne par produit.',
			required: true
		},
		{
			key: 'details',
			label: 'OuiRésa : produits vendus détails',
			hint: 'Fichier chiffre_affaires_….csv dont les premières colonnes sont « N° Facture » et « N° Commande » : les montants de chaque facture et avoir.',
			required: true
		},
		{
			key: 'payments',
			label: 'OuiRésa : journal des paiements',
			hint: 'Fichier journal_paiements_….csv.',
			required: true
		}
	],
	convert: (contents) =>
		convertOuiresa({
			orders: contents.orders ?? '',
			details: contents.details ?? '',
			payments: contents.payments ?? ''
		})
};

export const connectors = [standardConnector, ouiresaConnector];
