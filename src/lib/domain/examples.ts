import { toCsv } from './csv';

/** Invented files that show each import its expected shape: nothing here comes from a real association */
export interface ExampleFile {
	name: string;
	label: string;
	content: string;
	type?: string;
}

const csv = (name: string, label: string, header: readonly string[], rows: (string | number)[][]) =>
	({ name, label, content: toCsv([...header], rows), type: 'text/csv' }) satisfies ExampleFile;

export const bankExample: ExampleFile[] = [
	{
		name: 'releve-exemple.ofx',
		label: 'Relevé OFX d’exemple',
		type: 'application/x-ofx',
		content: `OFXHEADER:100
DATA:OFXSGML
VERSION:102

<OFX>
<BANKMSGSRSV1>
<STMTTRNRS>
<STMTRS>
<CURDEF>EUR
<BANKACCTFROM>
<BANKID>99999</BANKID>
<BRANCHID>00001</BRANCHID>
<ACCTID>00000000001</ACCTID>
<ACCTTYPE>CHECKING</ACCTTYPE>
</BANKACCTFROM>
<BANKTRANLIST>
<DTSTART>20270301
<DTEND>20270331
<STMTTRN>
<DTPOSTED>20270305
<TRNAMT>-45.00
<FITID>EX-0001
<NAME>CARTE 05/03 STATION DU PORT
<MEMO>ESSENCE
</STMTTRN>
<STMTTRN>
<DTPOSTED>20270312
<TRNAMT>160.00
<FITID>EX-0002
<NAME>VIR DURAND STAGE ETE
<MEMO>FACTURE F-1
</STMTTRN>
</BANKTRANLIST>
<LEDGERBAL>
<BALAMT>115.00
<DTASOF>20270331
</LEDGERBAL>
</STMTRS>
</STMTTRNRS>
</BANKMSGSRSV1>
</OFX>
`
	},
	csv(
		'releve-exemple.csv',
		'Relevé CSV d’exemple',
		['Date', 'Libellé', 'Montant', 'Référence'],
		[
			['02/03/2027', 'REMISE CB 123', '250,00', ''],
			['05/03/2027', 'FRAIS TENUE DE COMPTE', '-12,50', '']
		]
	)
];

export const expenseExample: ExampleFile[] = [
	csv(
		'depenses-exemple.csv',
		'Export des dépenses d’exemple',
		[
			'Numéro',
			'Date',
			'Montant',
			'Tiers',
			'Catégories',
			'Sous-catégorie',
			'Mode paiement',
			'Ref. Paiement',
			'Commentaire'
		],
		[
			[
				1,
				'05/03/2027',
				'-45,00',
				'Station du port',
				'Bateaux',
				'Carburant',
				'Carte bancaire',
				'05/03/2027',
				'Essence'
			],
			[
				2,
				'20/03/2027',
				'-120,00',
				'Chantier naval',
				'Bateaux',
				'Entretien',
				'Virement',
				'',
				'Révision'
			]
		]
	),
	csv(
		'rapprochement-exemple.csv',
		'Rapprochement bancaire d’exemple',
		['Ligne', 'Date de paiement proposée', 'Résultat'],
		[
			[1, '05/03/2027', 'trouvé'],
			[2, '', 'introuvable']
		]
	)
];

export const starterExample: ExampleFile[] = [
	csv(
		'postes.csv',
		'Postes du budget',
		['Poste', 'Groupe', 'Rôle', 'Prévision'],
		[
			['Ventes', 'Produits', 'Chiffre d’affaires', 'Rejeu N-1'],
			['Amortissements', 'Comptes', 'Dotations aux amortissements', 'Budget']
		]
	),
	csv(
		'historique.csv',
		'Historique bancaire',
		['Compte', 'Date', 'Date opération', 'Montant', 'Libellé', 'Poste'],
		[['00000000001', '2026-02-01', '2026-02-01', '200,00', 'REMISE CB 0', 'Ventes']]
	),
	csv(
		'regles.csv',
		'Règles de classement',
		['Texte', 'Poste', 'Nature', 'Montant minimum'],
		[['REMISE CB', 'Ventes', 'Prestations de services', '']]
	),
	csv(
		'budgets.csv',
		'Budgets',
		['Année', 'Poste', 'Montant', 'Réalisé'],
		[
			[2027, 'Ventes', '1000,00', ''],
			[2026, 'Amortissements', '', '-100,00']
		]
	),
	csv(
		'investissements.csv',
		'Plan d’investissement',
		[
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
		],
		[['Flotte', 'Bateau', 'Investissement', 2027, 'T2', 2, '1500,00', 'Emprunt', 5, 1, 'Oui']]
	)
];

export const salesExample: Record<string, ExampleFile[]> = {
	standard: [
		csv(
			'commandes-exemple.csv',
			'Commandes d’exemple',
			[
				'Commande',
				'Date',
				'Client',
				'Email',
				'Libellé',
				'Quantité',
				'Prix unitaire',
				'Compte',
				'Type',
				'Début',
				'Fin',
				'Factures'
			],
			[
				[
					'C-1',
					'2027-01-28',
					'Alice Martin',
					'alice@example.org',
					'Stage été',
					1,
					'160,00',
					'70615000',
					'stage',
					'2027-07-05',
					'2027-07-09',
					'F-1'
				],
				[
					'C-1',
					'2027-01-28',
					'Alice Martin',
					'alice@example.org',
					'Carte membre',
					1,
					'15,00',
					'70670000',
					'cotisation',
					'',
					'',
					'F-1'
				]
			]
		),
		csv(
			'paiements-exemple.csv',
			'Paiements d’exemple',
			['Commande', 'Facture', 'Date', 'Mode', 'Détail', 'Montant', 'Référence'],
			[
				['C-1', 'F-1', '2027-01-28', 'Carte bancaire', '', '100,00', ''],
				['C-1', 'F-1', '2027-02-10', 'Espèces', '', '75,00', '']
			]
		),
		csv(
			'factures-exemple.csv',
			'Factures d’exemple',
			['Facture', 'Commande', 'Date', 'Compte', 'Montant'],
			[
				['F-1', 'C-1', '2027-01-28', '70615000', '160,00'],
				['F-1', 'C-1', '2027-01-28', '70670000', '15,00']
			]
		)
	],
	ouiresa: [
		{
			name: 'commandes-exemple.csv',
			label: 'Commandes d’exemple',
			type: 'text/csv',
			content: [
				'Référence commande;Date de commande;Société;Nom du client;Prénom du client;Email du client;Nom du produit;Quantité du produit;Type du produit;Code comptable du produit;Date de début du produit;Date de fin du produit;Prix du produit TTC unitaire;Prix total de la commande TTC;Reste à payer de la commande',
				'C-1;2027-01-28 11:43:28;;MARTIN;ALICE;alice@example.org;Stage ete;1;stage;70615000;2027-07-05T07:00:00Z;2027-07-09T10:00:00Z;160,00;175,00;0,00',
				'C-1;2027-01-28 11:43:28;;MARTIN;ALICE;alice@example.org;Carte membre;1;cotisation;70670000;;;15,00;175,00;0,00'
			].join('\r\n')
		},
		{
			name: 'produits-vendus-exemple.csv',
			label: 'Produits vendus, détails (exemple)',
			type: 'text/csv',
			content: [
				'N° Facture;N° Commande;Date facture;Produits;Compte;Libellé;Total TTC;Total TVA',
				'F-1;C-1;28/01/2027;Stage ete;70615000;Stage ete;160,00;0,00',
				'F-1;C-1;28/01/2027;Carte membre;70670000;Carte membre;15,00;0,00'
			].join('\r\n')
		},
		{
			name: 'reglements-exemple.csv',
			label: 'Règlements d’exemple',
			type: 'text/csv',
			content: [
				'Date de règlement;Client;Facture;Commande;Produits;Informations complémentaires;Chèque;Espèce;Chèque vacances;Chèque vacances Connect;Compte client;CB au comptoir;Virement bancaire ;CB en ligne;Vente partenaire;Autre',
				'28/01/2027 11:53;ALICE MARTIN;F-1;C-1;Stage;;;;;;;100,00;;75,00;;'
			].join('\r\n')
		}
	]
};
