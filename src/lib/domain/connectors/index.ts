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
	files: ConnectorFile[];
	convert(contents: Record<string, string>): Conversion;
}

export const standardConnector: Connector = {
	id: 'standard',
	label: 'Format standard',
	system: '',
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
		}
	],
	convert: (contents) => ({
		sales: contents.sales ?? '',
		payments: contents.payments ?? '',
		warnings: []
	})
};

export const ouiresaConnector: Connector = {
	id: 'ouiresa',
	label: ouiresaSystem,
	system: ouiresaSystem,
	files: [
		{
			key: 'orders',
			label: 'OuiRésa : export des commandes',
			hint: 'Fichier commandes_export.csv, avec une ligne par produit.',
			required: true
		},
		{
			key: 'invoices',
			label: 'OuiRésa : journal des factures',
			hint: 'Fichier journal_factures_….csv.',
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
			invoices: contents.invoices ?? '',
			payments: contents.payments ?? ''
		})
};

export const connectors = [standardConnector, ouiresaConnector];
