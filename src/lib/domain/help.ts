export const help: { section: string; items: { question: string; steps: string[] }[] }[] = [
	{
		section: 'Dépenses',
		items: [
			{
				question: 'J’ai reçu une facture à payer',
				steps: [
					'Menu « Dépenses », puis « Ajouter une dépense ».',
					'Glissez le PDF ou la photo, puis choisissez le fournisseur et le montant.',
					'Répondez « Non, elle reste à payer ». Elle apparaît dans le tableau de bord.',
					'Le jour du paiement, ouvrez-la et cliquez sur « Marquer comme payée ».'
				]
			},
			{
				question: 'Je ne sais pas quelle catégorie choisir',
				steps: [
					'Ouvrez « M’aider à choisir la catégorie ».',
					'Décrivez l’achat en quelques mots, ou répondez à la question proposée.',
					'En cas de doute, cochez « Je ne suis pas sûr·e » : la dépense sera à vérifier.'
				]
			}
		]
	},
	{
		section: 'Ventes d’un outil externe',
		items: [
			{
				question: 'Je veux reprendre les ventes d’OuiRésa ou d’un autre outil',
				steps: [
					'Menu « Factures », puis « Importer des ventes » (réservé aux administrateurs).',
					'Choisissez l’outil : la page indique quels fichiers exporter et où les trouver.',
					'Déposez les fichiers, lisez les points à vérifier, puis importez.',
					'À refaire avec des exports récents : rien n’est créé en double.'
				]
			}
		]
	},
	{
		section: 'Banque',
		items: [
			{
				question: 'Je veux suivre le compte en banque',
				steps: [
					'Sur le site de la banque, téléchargez les opérations au format OFX, sur une période choisie.',
					'Menu « Banque », « Importer un relevé ». À refaire chaque mois.',
					'Ouvrez « Opérations à traiter » et acceptez d’abord les rapprochements.',
					'Classez ensuite le reste, en retenant des règles pour les libellés qui reviennent.'
				]
			},
			{
				question: 'J’ai rapproché ou classé par erreur',
				steps: ['Ouvrez l’opération, puis « Annuler le traitement ».']
			}
		]
	},
	{
		section: 'Budget',
		items: [
			{
				question: 'Je veux suivre et préparer le budget',
				steps: [
					'Menu « Budget » : comparez le réalisé, l’an passé et le budget par poste.',
					'Saisissez les montants, dépenses en négatif, puis « Enregistrer le budget ».',
					'Pour l’an prochain, pré-remplissez avec l’atterrissage puis ajustez.',
					'Les achats prévus se notent dans « Plan d’investissement ».'
				]
			}
		]
	},
	{
		section: 'Devis et factures',
		items: [
			{
				question: 'Je veux envoyer un devis puis une facture',
				steps: [
					'« Créer un devis » : l’aperçu se met à jour pendant la saisie.',
					'« Valider et numéroter », puis « Télécharger le PDF » et envoyez-le au client.',
					'Quand le client accepte : « Transformer en facture », puis « Valider et numéroter ».',
					'Quand l’argent arrive : « Enregistrer le règlement ».'
				]
			},
			{
				question: 'Je me suis trompé·e',
				steps: [
					'Une dépense se modifie ou s’annule.',
					'Une facture validée ne se modifie pas : annulez-la (un avoir est créé), puis refaites-en une.',
					'Rien ne disparaît des écritures comptables.'
				]
			}
		]
	},
	{
		section: 'Comptabilité et administration',
		items: [
			{
				question: 'Le cabinet comptable demande les comptes',
				steps: [
					'Menu « Comptabilité », choisissez l’exercice.',
					'Cliquez sur « Télécharger l’archive complète ».'
				]
			},
			{
				question: 'Je veux donner un accès à quelqu’un',
				steps: [
					'Un administrateur configure une fois l’envoi d’e-mails (Réglages, E-mail).',
					'Réglages, Utilisateurs : saisissez le nom, l’adresse et le profil.',
					'La personne reçoit un lien pour choisir son mot de passe.'
				]
			},
			{
				question: 'J’ai oublié mon mot de passe',
				steps: [
					'Sur la page de connexion, cliquez sur « Mot de passe oublié ? ».',
					'Ouvrez le lien reçu par e-mail dans l’heure.'
				]
			}
		]
	}
];
