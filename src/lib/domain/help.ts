export const help: { section: string; items: { question: string; steps: string[] }[] }[] = [
	{
		section: 'Dépenses',
		items: [
			{
				question: 'J’ai reçu une facture à payer',
				steps: [
					'Menu « Dépenses », puis « Ajouter une dépense ».',
					'Glissez le PDF ou la photo, puis choisissez le fournisseur et le montant.',
					'Répondez « Non, elle reste à payer ». Elle apparaît à l’accueil.',
					'Le jour du paiement, ouvrez-la : indiquez le montant, la date et le moyen, puis « Enregistrer le paiement ».'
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
					'Menu « Factures clients », puis « Importer des ventes » (réservé aux administrateurs).',
					'Choisissez l’outil : la page indique quels fichiers exporter et où les trouver.',
					'Déposez les fichiers, lisez les points à vérifier, puis importez.',
					'À refaire avec des exports récents : rien n’est créé en double.'
				]
			}
		]
	},
	{
		section: 'Caisse enregistreuse',
		items: [
			{
				question: 'Ajouter ou modifier un article vendu',
				steps: [
					'Application « Ventes », onglet « Produits et tarifs ».',
					'« Nouveau produit » ou « Modifier » : nom, prix, et une image (sur téléphone, « Prendre une photo »).',
					'Décochez « En vente à la caisse » pour le retirer sans le supprimer.'
				]
			}
		]
	},
	{
		section: 'Temps de travail',
		items: [
			{
				question: 'Je veux noter mes heures de la semaine',
				steps: [
					'Menu « Temps de travail », puis « Mes heures ».',
					'Notez dans la case de chaque jour les heures faites, ou choisissez l’absence.',
					'« Enregistrer ».'
				]
			},
			{
				question: 'Je veux savoir s’il y aura trop ou pas assez d’heures en fin d’année',
				steps: [
					'Menu « Temps de travail », puis le nom de la personne.',
					'Lisez « Atterrissage au 31 décembre ».',
					'La direction peut changer les heures des journées à venir dans le calendrier : le total suit pendant la saisie. « Enregistrer » pour le garder.'
				]
			}
		]
	},
	{
		section: 'Emprunts',
		items: [
			{
				question: 'Je n’ai pas le tableau d’amortissement du prêteur',
				steps: [
					'Ouvrez l’emprunt, « Modifier » : taux, durée et date de la première échéance.',
					'Prêt versé en plusieurs fois : « Déblocages », une ligne par somme reçue.',
					'Sur la page des échéances, « Calculer les échéances à venir ».'
				]
			}
		]
	},
	{
		section: 'Inventaire',
		items: [
			{
				question: 'Je viens d’acheter du matériel',
				steps: [
					'Enregistrez la dépense avec une catégorie d’immobilisation.',
					'Sur la dépense, cadre « Inventaire » : « Nouvelle fiche », ou « Rattacher à une fiche existante » pour des voiles ou un moteur.',
					'Plusieurs articles identiques : indiquez leur nombre, puis une fiche chacun ou une seule pour le lot.'
				]
			},
			{
				question: 'Un bateau a plusieurs éléments, ou fait partie d’un parc',
				steps: [
					'« Familles et parcs » : créez la famille, puis le parc.',
					'Sur la fiche, « Modifier la fiche » : choisissez la famille ou le parc.',
					'Cadre « Éléments » : créez ou rattachez voiles, gréement, moteur. « Détacher ou déplacer » se trouve sur l’élément.'
				]
			},
			{
				question: 'Je veux prévoir un entretien ou un contrôle',
				steps: [
					'Menu « Inventaire » (ou la page d’un parc, ou une fiche) : « Planifier une maintenance ».',
					'Indiquez quoi, la date, et cochez le matériel concerné.',
					'Elle est rappelée 30 jours avant (cloche en haut de l’écran et accueil). Une fois faite : « Fait ».'
				]
			},
			{
				question: 'Un bateau a été réparé, vendu ou jeté',
				steps: [
					'Menu « Inventaire », ouvrez la fiche.',
					'Cliquez sur « Ajouter au journal » : date, nature et facture.',
					'La nature « Mise au rebut ou vente » sort le matériel du parc.'
				]
			},
			{
				question: 'Je veux retrouver la facture d’un matériel déjà là',
				steps: [
					'Sur la ligne de la valeur ou du journal : « Enregistrer et chercher la facture ».',
					'Tapez un fournisseur, un mot ou un montant : toutes les années sont cherchées, dépenses et débits bancaires.',
					'« Rattacher ». Pour créer une valeur à partir d’une facture : « Partir d’une facture » sur la fiche.'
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
					'Application « Trésorerie », « Importer un relevé ». À refaire chaque mois.',
					'Ouvrez « Opérations à traiter » et acceptez d’abord les rapprochements.',
					'Classez ensuite le reste, en retenant des règles pour les libellés qui reviennent.'
				]
			},
			{
				question: 'J’ai rapproché ou classé par erreur',
				steps: ['Ouvrez l’opération, puis « Défaire le traitement ».']
			}
		]
	},
	{
		section: 'Budget',
		items: [
			{
				question: 'Je veux suivre et préparer le budget',
				steps: [
					'Menu « Budget » : d’après la comptabilité, où en est l’année et où elle devrait finir.',
					'Onglet « Trésorerie » : d’après la banque, l’argent disponible et les années comparées.',
					'Onglet « Détail et saisie » : le montant de chaque poste.',
					'Saisissez les montants, dépenses en négatif, puis « Enregistrer le budget ».',
					'Pour l’an prochain, pré-remplissez avec l’atterrissage puis ajustez.',
					'Les achats prévus se notent dans « Plan d’investissement ».'
				]
			},
			{
				question: 'Je veux comparer avec les années passées',
				steps: [
					'« Budget » > « Années passées » > « Reprendre une année » (administrateurs).',
					'Choisissez le fichier des écritures (FEC) de votre expert-comptable.',
					'Les ventes se regroupent par activité dans « Budget » > « Activités ».'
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
					'Quand l’argent arrive : sur la facture, « Enregistrer le règlement ».'
				]
			},
			{
				question: 'Je me suis trompé·e',
				steps: [
					'Une dépense se modifie ou s’annule : ouvrez-la, « Modifier la dépense ».',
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
				question: 'Je dois passer une écriture que ni une facture ni la banque ne produisent',
				steps: [
					'Menu « Comptabilité », puis « Voir les écritures diverses » (réservé aux administrateurs).',
					'« Saisir une écriture » : partez d’un cas courant ou remplissez les lignes, débit égal au crédit.',
					'Cochez « Extourner » pour une régularisation de fin d’année, joignez la pièce, puis comptabilisez.',
					'Une erreur se corrige en annulant l’écriture, puis en la saisissant de nouveau.'
				]
			},
			{
				question: 'Comment mettre à jour l’application ?',
				steps: [
					'Ouvrez Réglages (réservé aux administrateurs) et cliquez « Vérifier les mises à jour ».',
					'Si une version est disponible, téléchargez d’abord une sauvegarde.',
					'Cliquez « Mettre à jour », puis saisissez votre mot de passe. Si le bouton n’existe pas, suivez les commandes affichées.',
					'Patientez : la page indique la fin de l’installation. Le numéro de version est en bas de cette page d’aide.'
				]
			},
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
					'Réglages, Utilisateurs, « Inviter une personne » : le nom, l’adresse et le niveau d’accès sur chaque application.',
					'La personne reçoit un lien pour choisir son mot de passe.'
				]
			},
			{
				question: 'Je veux l’application sur mon téléphone',
				steps: [
					'Ouvrez-la dans le navigateur du téléphone et connectez-vous.',
					'Android (Chrome) : menu, « Installer l’application » ou « Ajouter à l’écran d’accueil ».',
					'iPhone (Safari) : bouton Partager, « Sur l’écran d’accueil ».'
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
	},
	{
		section: 'Adhérents et courriels',
		items: [
			{
				question: 'Je veux écrire à tous les adhérents à jour',
				steps: [
					'Application « Communication », « Nouveau message ».',
					'« Choisir le public », cochez « Adhérents à jour », puis « Valider le public ».',
					'« Vérifier les adresses », retirez ou ajoutez des personnes, puis « J’ai vérifié les adresses ».',
					'« Modifier le message », « Envoyer un test » à votre adresse, puis « Envoyer… ».'
				]
			},
			{
				question: 'Quelqu’un demande à ne plus recevoir nos messages',
				steps: [
					'Communication, onglet « Adresses », « Enregistrer une désinscription ».',
					'Indiquez l’adresse et comment la demande est arrivée : elle ne reçoit plus aucun message de masse.'
				]
			},
			{
				question: 'Je veux reprendre les adhérents d’OuiRésa',
				steps: [
					'Application « Contacts », « Importer depuis OuiRésa » (réservé aux administrateurs).',
					'Déposez les trois exports, lisez l’analyse, classez les titres inconnus, puis « Importer ».',
					'À refaire avec des exports récents : rien n’est créé en double.'
				]
			}
		]
	},
	{
		section: 'Équipe',
		items: [
			{
				question: 'Je veux confier une tâche à quelqu’un',
				steps: [
					'« Équipe » > « Pilotage » ou « Mon agenda », puis « Nouvelle action ».',
					'Écrivez ce qu’il faut faire, l’échéance et la durée estimée.',
					'Choisissez le responsable (réservé à la direction), puis « Créer l’action ».'
				]
			},
			{
				question: 'Je veux savoir si un événement sera prêt',
				steps: [
					'« Équipe » > « Événements » : chaque événement dit s’il est dans les temps, à surveiller ou en danger.',
					'Ouvrez-le : la raison est écrite, avec les actions en cause.'
				]
			}
		]
	}
];
