/** The user manual shown under /aide. Update it with every change a user can notice. */
export interface ManualSection {
	title: string;
	text?: string;
	steps?: string[];
	points?: string[];
	/** Page to open from the section, shown only to whoever may open it */
	link?: { href: string; label: string; write?: boolean };
}

export interface ManualChapter {
	slug: string;
	title: string;
	about: string;
	sections: ManualSection[];
}

export const manual: ManualChapter[] = [
	{
		slug: 'commencer',
		title: 'Pour commencer',
		about: 'À quoi sert l’application, comment s’y repérer et quoi faire selon vos accès.',
		sections: [
			{
				title: 'L’idée en une phrase',
				text: 'Vous enregistrez ce que vous dépensez, ce que vous facturez et ce qui passe par la banque et la caisse : la comptabilité s’écrit toute seule.',
				points: [
					'Chaque dépense et chaque facture porte une catégorie, qui désigne le bon compte.',
					'Rien ne s’efface des écritures : une erreur se corrige en annulant puis en recommençant.',
					'Le budget, la trésorerie et les fichiers du cabinet se calculent à partir de cette saisie.'
				]
			},
			{
				title: 'Se repérer',
				text: 'L’application est une suite d’applications. L’accueil les présente et rappelle ce qui reste à faire : commencez toujours par là. Le bouton en forme de grille, en haut à gauche, passe d’une application à l’autre ; la loupe cherche un contact, une dépense, une facture ou un matériel.',
				points: [
					'Dépenses, Ventes (avec la caisse enregistreuse), Contacts : les factures, l’accueil de l’association et toutes les personnes avec qui elle est en relation.',
					'Trésorerie, Budget, Comptabilité : l’argent, de la banque aux comptes.',
					'Matériel, Équipe, Mes heures, Communication : l’inventaire, les actions et le planning de l’équipe, ma saisie du temps, les courriels à plusieurs personnes.',
					'Administration : les réglages, réservés aux administrateurs.',
					'Une application absente est désactivée, ou vos accès ne l’ouvrent pas. Chaque application s’ouvre sur l’exercice en cours.',
					'Dans un tableau, un clic n’importe où sur la ligne ouvre la fiche, comme le nom en début de ligne. Après avoir validé ou annulé, vous revenez à la page d’où vous veniez, au même endroit.',
					'Si vous avez saisi quelque chose sans l’enregistrer, l’application vous le rappelle avant de quitter la page : « Rester sur la page » ou « Quitter sans enregistrer ». Le navigateur pose la même question si vous rechargez la page ou fermez l’onglet.'
				],
				link: { href: '/', label: 'Ouvrir l’accueil' }
			},
			{
				title: 'Sur votre téléphone',
				text: 'L’application s’ajoute à l’écran d’accueil avec son icône « Compta » et s’ouvre comme une application. Elle a besoin d’internet. La première fois, reconnectez-vous.',
				points: [
					'Android (Chrome) : menu du navigateur, puis « Installer l’application » ou « Ajouter à l’écran d’accueil ».',
					'iPhone (Safari) : bouton Partager, puis « Sur l’écran d’accueil ».',
					'Un ancien raccourci garde son ancienne icône : supprimez-le, puis ajoutez-le de nouveau.'
				]
			},
			{
				title: 'Votre profil',
				text: 'Il fixe ce que vous pouvez faire. Un administrateur peut aussi fermer certaines parties.',
				points: [
					'Administrateur : tout, y compris les réglages, la clôture et les sauvegardes.',
					'Saisie : enregistre et modifie les dépenses, les ventes, la banque, l’inventaire…',
					'Lecture : consulte sans rien changer.',
					'Cabinet comptable : consulte et télécharge les pièces et les exports.',
					'Salarié : uniquement son temps de travail.'
				],
				link: { href: '/profil', label: 'Voir mon profil' }
			},
			{
				title: 'Par où commencer',
				steps: [
					'Vous installez l’application : suivez « Mettre l’association en place ».',
					'L’association avait déjà une comptabilité : suivez ensuite « Reprendre l’existant ».',
					'Vous rejoignez une association déjà installée : lisez « Dépenses », puis « Devis, factures et recettes ».',
					'Vous êtes trésorier ou trésorière : ajoutez « La banque », « Chaque mois » et « La fin de l’année ».'
				]
			},
			{
				title: 'Au fil de l’année',
				points: [
					'Dès qu’une facture arrive : l’ajouter dans « Dépenses ».',
					'Chaque semaine : regarder l’accueil, importer le relevé, traiter les opérations.',
					'Chaque mois : compter la caisse, vérifier, verrouiller le mois.',
					'Une fois par an : préparer le budget, puis clôturer l’exercice avec le cabinet comptable.'
				]
			}
		]
	},
	{
		slug: 'mise-en-place',
		title: 'Mettre l’association en place',
		about: 'Une seule fois, par la première personne administratrice.',
		sections: [
			{
				title: 'Identité et documents',
				text: 'À la première connexion, « Bienvenue » demande le nécessaire. Tout se retrouve ensuite dans les réglages.',
				steps: [
					'Association : nom, adresse, SIRET.',
					'Devis et factures : mentions, délais, premier mois de l’exercice.',
					'Logo, envoi des e-mails et numérotation : facultatifs, à compléter quand vous voulez.'
				],
				link: { href: '/reglages/association', label: 'Identité et logo' }
			},
			{
				title: 'Choisir les parties utiles',
				text: 'Banque, budget, inventaire, conventions, emprunts, ventes d’un outil externe et régularisations se désactivent si vous n’en avez pas l’usage. La vente au comptoir et le temps de travail sont à activer. Les données restent.',
				link: { href: '/reglages/modules', label: 'Modules' }
			},
			{
				title: 'Catégories et comptes',
				text: 'Les catégories courantes sont déjà là. Ajoutez les vôtres si besoin. Un axe d’analyse, facultatif, permet de suivre aussi par activité, projet ou site.',
				link: { href: '/reglages/comptes', label: 'Catégories et comptes' }
			},
			{
				title: 'Donner des accès',
				steps: [
					'Réglez une fois l’envoi des e-mails : Réglages > E-mail, puis « Envoyer un test ».',
					'Réglages > Utilisateurs > « Inviter une personne » : nom, adresse, puis le niveau d’accès sur chaque application (modèles de départ au choix).',
					'La personne reçoit un lien pour choisir son mot de passe.'
				],
				link: { href: '/reglages/utilisateurs', label: 'Utilisateurs' }
			},
			{
				title: 'Vérifier les sauvegardes',
				text: 'Une sauvegarde se fait toute seule à la première visite, quand la dernière a plus de 24 heures, ou par la tâche planifiée du soir si personne ne vient. Si elle échoue, les administrateurs reçoivent un e-mail (une fois par jour au plus) quand l’envoi d’e-mails est réglé. Téléchargez-en une de temps en temps et gardez-la ailleurs que sur le serveur.',
				link: { href: '/reglages/sauvegardes', label: 'Sauvegardes' }
			}
		]
	},
	{
		slug: 'reprise',
		title: 'Reprendre l’existant',
		about: 'Partir du dernier bilan et rapporter ce qui était tenu ailleurs.',
		sections: [
			{
				title: 'Par où commencer',
				text: 'Réglages > « Démarrer ou reprendre l’existant » liste, dans l’ordre, les imports à faire une fois (soldes d’ouverture, fichiers de l’ancien outil, années passées, matériel) et rappelle ceux qui se refont régulièrement (relevé bancaire, ventes).',
				link: { href: '/reglages/demarrer', label: 'Démarrer ou reprendre l’existant' }
			},
			{
				title: 'Les soldes d’ouverture',
				text: 'À faire avant de saisir l’exercice en cours : sans eux, la banque, la caisse et les dettes partent de zéro.',
				steps: [
					'Demandez au cabinet le dernier bilan détaillé, compte par compte.',
					'Réglages > Soldes d’ouverture : saisissez les montants puis « Enregistrer les soldes d’ouverture », ou « Importer la balance » (CSV).',
					'Vérifiez que la banque et la caisse affichent les bons montants.'
				],
				link: { href: '/reglages/ouverture', label: 'Soldes d’ouverture' }
			},
			{
				title: 'Les années passées, pour comparer',
				steps: [
					'Demandez au cabinet le fichier des écritures (FEC) de chaque année.',
					'« Budget » > « Années passées » > « Reprendre une année » (administrateurs). L’année en cours ne se reprend pas ainsi.'
				],
				link: { href: '/budget/historique', label: 'Années passées' }
			},
			{
				title: 'Les relevés bancaires',
				text: 'Importez les relevés depuis le début de l’exercice. Les banques ne donnent souvent accès qu’à 90 jours en ligne : au-delà, demandez-leur les fichiers.',
				link: { href: '/banque/importer', label: 'Importer un relevé', write: true }
			},
			{
				title: 'Le matériel',
				text: 'L’inventaire se reprend avec deux modèles de fichiers CSV, « matériel » et « valeurs » (administrateurs).',
				link: { href: '/inventaire/import', label: 'Importer l’inventaire' }
			},
			{
				title: 'Les ventes d’un outil externe',
				text: 'Les commandes et paiements d’un outil de billetterie ou de réservation se reprennent par fichiers. Reprendre les mêmes fichiers ne crée aucun doublon.',
				link: { href: '/ventes/import', label: 'Importer des ventes' }
			},
			{
				title: 'D’anciens fichiers de dépenses',
				text: 'Des dépenses tenues dans un tableur se reprennent depuis un fichier CSV.',
				link: { href: '/reglages/import', label: 'Reprise des fichiers de l’ancien outil' }
			}
		]
	},
	{
		slug: 'depenses',
		title: 'Dépenses',
		about: 'Factures à payer, frais à rembourser, justificatifs.',
		sections: [
			{
				title: 'Ajouter une dépense',
				steps: [
					'« Dépenses » > « Ajouter une dépense ».',
					'La facture : glissez le PDF ou la photo.',
					'Les informations : fournisseur, objet, montant total, date, catégorie.',
					'Le paiement : « Oui, elle est payée » ou « Non, elle reste à payer ».',
					'« Enregistrer la dépense ».'
				],
				link: { href: '/depenses/nouvelle', label: 'Ajouter une dépense', write: true }
			},
			{
				title: 'Choisir la catégorie',
				points: [
					'« M’aider à choisir la catégorie » : décrivez l’achat en quelques mots.',
					'La catégorie habituelle du fournisseur est proposée.',
					'En cas de doute, cochez « Je ne suis pas sûr·e » : la dépense sera à vérifier.'
				]
			},
			{
				title: 'Il manque une information',
				text: '« Garder en brouillon » met la pièce de côté sans rien comptabiliser. On la retrouve par le bouton « À compléter » des dépenses.'
			},
			{
				title: 'Payer',
				steps: [
					'Le jour du paiement, ouvrez la dépense : « Enregistrer le paiement ».',
					'Indiquez le montant (un paiement partiel est possible), la date et le moyen.',
					'Quand le relevé arrive, l’opération de la banque se rapproche de ce paiement (« Rapprocher avec la banque » sur la dépense).',
					'« Est-elle déjà payée ? » est présélectionné « Oui » pour une note de frais, et selon vos dernières saisies ; changez-le si besoin.',
					'Plusieurs factures d’affilée : « Enregistrer et en ajouter une autre » garde la page prête pour la suivante ; « Dupliquer » repart d’une dépense semblable.'
				],
				link: { href: '/depenses', label: 'Voir les dépenses' }
			},
			{
				title: 'Une note de frais',
				text: 'Choisissez « Une note de frais » puis la personne à rembourser, au lieu du fournisseur. En brouillon, la note se soumet puis s’approuve ou se refuse. Si la personne renonce au remboursement : « Abandonner le remboursement » enregistre un don.'
			},
			{
				title: 'Acheter du matériel',
				text: 'Les catégories d’immobilisation suivent les comptes du cabinet : bateaux, moteurs et matériel nautique (2188), voiles, mâts et gréements (2181), outillage et machines (215), véhicules et remorques (2182), matériel informatique et de bureau (2183). Avec une catégorie d’immobilisation, le cadre « Inventaire » de la dépense propose « Nouvelle fiche » ou « Rattacher à une fiche existante ».'
			},
			{
				title: 'Corriger',
				points: [
					'« Modifier la dépense » : l’ancienne écriture est annulée et une nouvelle est passée.',
					'« Découper » : plusieurs lignes (catégorie, axe, période) pour une même facture ; si la facture est jointe à la dépense, elle s’affiche à côté du découpage (sur téléphone, sous « Voir la facture »).',
					'« Corriger les paiements » : si un paiement a été mal saisi.'
				]
			}
		]
	},
	{
		slug: 'recettes',
		title: 'Devis, factures et recettes',
		about: 'Vendre une prestation, encaisser au comptoir, noter cotisations et dons.',
		sections: [
			{
				title: 'Du devis au règlement',
				steps: [
					'« Devis » > « Créer un devis » : le client et la prestation, puis les produits, les coûts (facultatif) et le prix. « Dupliquer » repart d’un devis ou d’une facture existants.',
					'« Valider et numéroter », puis « Télécharger le PDF » et envoyez-le.',
					'Le client répond : « Devis accepté » ou « Devis refusé ».',
					'« Transformer en facture », puis « Valider et numéroter ».',
					'L’argent arrive : sur la facture, « Enregistrer le règlement ».'
				],
				link: { href: '/ventes?type=devis', label: 'Voir les devis' }
			},
			{
				title: 'Brouillon, acompte, avoir',
				points: [
					'Un brouillon se supprime. Un devis validé ne se supprime plus.',
					'Un acompte reçu sur un devis : bouton « Acomptes » ; il sera déduit de la facture.',
					'Une facture validée ne se modifie pas : « Annuler par un avoir » ouvre une page qui explique ce qui suit, puis crée l’avoir ; refaites ensuite une facture.'
				]
			},
			{
				title: 'La caisse enregistreuse (buvette, boutique)',
				steps: [
					'Une fois le module « Caisse enregistreuse » activé, créez les articles dans « Ventes », onglet « Produits et tarifs », avec « En vente à la caisse ».',
					'« Ouvrir la caisse », en haut de l’application « Ventes » : la caisse occupe tout l’écran. « Plein écran » cache aussi la barre du navigateur ; « Quitter la caisse » ramène aux ventes.',
					'Touchez les articles, choisissez le moyen de paiement (espèces, carte, chèque, chèque vacances, virement ou autre), « Encaisser ».',
					'Les cartes, chèques vacances et virements attendent la banque : « Banque › Encaissements » les rapproche des remises du relevé, comme pour un outil de vente externe. Les chèques passent par « Chèques en main », puis la remise en banque.',
					'En fin de journée, onglet « Caisse du jour » : « Clôturer la journée » puis comptez la caisse.'
				],
				link: { href: '/comptoir', label: 'Ouvrir la caisse', write: true }
			},
			{
				title: 'Subventions, cotisations, dons',
				points: [
					'« Autres recettes » > « Enregistrer une recette » : une recette sans facture, comme une subvention.',
					'« Cotisations » : qui a payé, et jusqu’à quand. La liste réunit les recettes saisies ici, les cotisations importées d’OuiRésa et celles ajoutées sur une fiche ; la colonne « Origine » le dit, et la liste se filtre par type et par origine. Ne ressaisissez pas une cotisation venue d’OuiRésa : sa comptabilité passe par l’import des ventes. Une cotisation ajoutée sur une fiche ne crée pas de recette.',
					'Plusieurs cotisations ou recettes d’affilée : « Enregistrer et en ajouter une autre » garde la date et le moyen de paiement.',
					'« Dons et reçus » : « Générer le reçu » pour le don d’un particulier. Le mécénat d’entreprise a son propre modèle, établi ailleurs.'
				],
				link: { href: '/operations', label: 'Autres recettes' }
			},
			{
				title: 'Les ventes d’un outil externe',
				text: 'Elles se lisent ici mais ne se modifient pas : réimportez des fichiers récents pour les mettre à jour. « Reclasser les lignes » corrige un compte de produits.'
			}
		]
	},
	{
		slug: 'banque',
		title: 'La banque',
		about: 'Importer le relevé et expliquer chaque opération.',
		sections: [
			{
				title: 'Importer le relevé (chaque semaine ou chaque mois)',
				steps: [
					'Sur le site de la banque, téléchargez les opérations au format OFX (le CSV est aussi accepté).',
					'Onglet « Banque » > bouton « Importer un relevé » (les autres pages de la Trésorerie sont les onglets du haut).',
					'Les opérations déjà importées sont reconnues : les périodes peuvent se chevaucher.'
				],
				link: { href: '/banque/importer', label: 'Importer un relevé', write: true }
			},
			{
				title: 'Traiter les opérations',
				steps: [
					'« Opérations à traiter » : commencez par « Accepter les rapprochements évidents ».',
					'Ouvrez une à une celles marquées « Proposition » et vérifiez.',
					'Sans facture (frais bancaires, salaires, subvention…) : « Classer l’opération ».',
					'Pour un libellé qui revient, cochez « Créer ensuite une règle pour les libellés semblables ».'
				],
				link: { href: '/banque/operations', label: 'Voir les opérations' }
			},
			{
				title: 'Rapprocher ou classer ?',
				points: [
					'Rapprocher : l’opération paie une facture ou un mouvement déjà saisi. C’est toujours le premier choix.',
					'Classer : il n’y a pas de facture dans l’application.',
					'En classant, les premiers choix de la liste sont ceux de la règle qui s’applique, puis ceux déjà faits pour des libellés semblables.',
					'Classer une opération qui a déjà sa facture la compte deux fois.',
					'Une erreur : ouvrez l’opération, « Défaire le rapprochement » ou « Défaire le traitement ».'
				]
			},
			{
				title: 'Cas particuliers',
				points: [
					'« Virements entre comptes » : un débit et un crédit identiques entre vos comptes.',
					'Échéance d’emprunt : répartissez entre capital et intérêts.',
					'« Encaissements » : relie aux crédits du relevé les paiements d’un outil externe et ceux de la vente au comptoir (cartes, chèques vacances, virements). La page liste d’abord chaque rapprochement proposé (opération et paiements) : relisez-la avant « Rapprocher automatiquement ». L’onglet « À traiter » vous y renvoie quand il y en a.',
					'« Virements déjà traités, à rapprocher » : un virement (recette ou remboursement) comptabilisé ou ignoré à partir du relevé et que l’outil de vente a aussi enregistré (même montant, même nom). S’il était comptabilisé, « Annuler l’écriture du relevé et rapprocher » garde l’écriture de la vente ; s’il était ignoré, « Rapprocher » suffit. Plus bas, « Contrôles » : un cumul de l’année pour chaque mode de paiement (ce qu’aucune opération bancaire n’explique encore), puis l’écart mois par mois pour les cartes et les chèques. Ce tableau compte toutes les remises, même ignorées, et tous les paiements, même rattachés par lot : il l’indique au-dessus. Une remise déposée en début de mois couvre souvent le mois précédent ; c’est le cumul qui doit rester proche de zéro.',
					'Comment les cartes sont rapprochées : le total de la remise doit être exact au centime, avec au plus le nombre de transactions annoncé (« NB »), parmi les paiements pris dans les 10 jours qui la précèdent. Si l’outil de vente indique le canal du paiement (« En ligne », « Au comptoir »), l’application apprend quel contrat de la banque correspond à chaque canal et ne mélange plus les deux. Quand plusieurs groupes conviennent, il prend le plus probable : des paiements d’un même jour, le plus près de la remise en jours ouvrés (un terminal remet la journée, la banque crédite le jour ouvré suivant, ni le week-end ni un jour férié). Un paiement saisi après la remise (jusqu’à 30 jours, 15 pour un chèque) ou bien antérieur à elle n’est jamais rapproché seul : il est proposé dans « À choisir », à vérifier.',
					'« À rapprocher ensemble » : deux remises proches, sans paiement chacune, dont le total est exactement celui de paiements restés seuls, parce qu’une vente a été réglée en deux transactions (deux cartes, deux terminaux) mais saisie en un seul paiement. Ce n’est proposé que si c’est la seule répartition possible, qui est affichée ; des paiements saisis jusqu’à un mois après les remises sont regardés si rien d’autre ne convient, et c’est signalé. Le mieux est de corriger le paiement dans l’outil de vente (deux lignes) et de réimporter ; sinon, vérifiez les tickets du terminal et « Rapprocher ensemble » en donnant la raison, gardée au journal avec votre nom. Défaire le rapprochement d’une des deux remises défait le groupe.',
					'« Chèques-vacances encore comptés en banque » : un chèque-vacances importé ou vendu au comptoir attend son remboursement par l’ANCV sur le compte 5118, Chèques-vacances à encaisser, et passe en banque quand le virement de l’ANCV est rapproché. Ceux importés avant cette règle sont listés : cochez ceux que l’ANCV n’a pas encore remboursés (laissez ceux qu’un virement déjà comptabilisé a couverts), puis « Passer les chèques-vacances cochés en attente » les y porte, à la date de chaque paiement.',
					'« À un écart près » : une remise sans aucun groupe au centime près, dont un groupe de paiements restés seuls, saisi dans le délai habituel et avec le nombre de transactions annoncé par la banque, s’approche à 1 € près (à défaut, des paiements d’un même jour saisis jusqu’à un mois après la remise, ce qui est signalé). Le plus souvent, un montant a été saisi autrement dans l’outil de vente : corrigez-le et réimportez, la remise se rapprochera sans écart. Si la banque a vraiment reçu un autre montant, dites d’où vient l’écart et « Rapprocher avec l’écart » : il est comptabilisé à part (658 s’il manque en banque, 758 si elle a reçu plus), et votre explication reste au journal. Défaire le rapprochement contre-passe cette écriture. Si la banque n’a débité aucune commission à part pour cette remise, c’est signalé : un manque de la taille d’une commission est alors refusé, il se passe en frais bancaires.',
					'Les propositions sont lues ensemble : un même paiement ne peut aller qu’à une remise. Un choix qui laisserait une autre remise sans aucun groupe n’est pas montré ; s’il ne reste qu’une façon d’expliquer plusieurs remises à la fois, c’est elle qui est proposée, et c’est dit. Quand des remises demandent les mêmes paiements et ne peuvent pas être justes toutes ensemble, chacune nomme les autres : vérifiez sur les tickets du terminal ou les bordereaux laquelle est la bonne. Rapprocher l’une libère ou retire aussitôt la proposition des autres.',
					'La pastille de l’onglet « À traiter » compte les opérations qui attendent un traitement.',
					'Chèques reçus : voir « Les espèces et les chèques ».'
				]
			}
		]
	},
	{
		slug: 'caisse',
		title: 'Les espèces et les chèques',
		about: 'Les espèces, leur comptage et les remises de chèques.',
		sections: [
			{
				title: 'Noter les espèces',
				points: [
					'« Espèces reçues » : un règlement ou une recette.',
					'« Espèces versées » : une dépense ou un remboursement.',
					'Vous ne savez pas encore à quoi elles correspondent : laissez-les « à rattacher » et complétez plus tard.',
					'« Versement ou retrait en banque » : l’argent passe de la caisse au compte, ou l’inverse.',
					'Un versement saisi à la main avant l’import du relevé se rapproche seul à l’import (même montant à 1 € près, compté par la banque le jour saisi ou dans les 30 jours suivants). Si les montants diffèrent, votre saisie est corrigée avec celui du relevé ; si la caisse a déjà été comptée, verrouillée ou clôturée, elle reste telle quelle et l’écart est comptabilisé à part (658 ou 758). S’il y a un doute, ou si le relevé est déjà importé, la page le propose sous « Déjà saisis à la main, à rapprocher » : « Rapprocher », ou « C’est un autre mouvement ».',
					'Si le mouvement est déjà en caisse, repris du relevé ou saisi une première fois, un avertissement s’affiche avant d’enregistrer.'
				],
				link: { href: '/caisse', label: 'Ouvrir les espèces et chèques' }
			},
			{
				title: 'Compter la caisse',
				steps: [
					'« Compter la caisse » : indiquez ce que vous avez réellement en main.',
					'L’écart éventuel est enregistré et reste « à justifier » jusqu’à son explication.',
					'« Contrôles » liste les mouvements sans explication, et les versements ou retraits saisis que le relevé ne montre pas : après 30 jours, vérifiez le bordereau.',
					'Un mouvement ajouté à une date antérieure à un comptage change le montant compté : l’application prévient, refaites alors le comptage.'
				],
				link: { href: '/caisse/comptage', label: 'Compter la caisse', write: true }
			},
			{
				title: 'Déposer des chèques',
				steps: [
					'Un chèque enregistré sur une facture reste « en main ».',
					'« Caisse » > « Chèques en main » : cochez ceux d’un même dépôt, « Enregistrer la remise ».',
					'La ligne du relevé se rapproche ensuite de la remise.'
				],
				link: { href: '/caisse/cheques', label: 'Chèques en main' }
			}
		]
	},
	{
		slug: 'chaque-mois',
		title: 'Chaque mois',
		about: 'La liste à cocher pour que les comptes restent justes.',
		sections: [
			{
				title: 'Vérifier le mois écoulé',
				steps: [
					'Toutes les factures reçues sont saisies, avec leur justificatif.',
					'Le relevé du mois est importé et il ne reste aucune opération à traiter.',
					'La caisse est comptée et les écarts sont justifiés.',
					'Le solde de la banque affiché est celui du relevé.',
					'Les factures clients en retard sont relancées.'
				],
				link: { href: '/', label: 'Ouvrir l’accueil' }
			},
			{
				title: 'Verrouiller (administrateurs)',
				text: 'Une fois le mois vérifié, « Verrouiller » jusqu’à sa fin : plus rien ne s’y crée ni ne s’y modifie. Lever un verrou demande un motif.',
				link: { href: '/reglages/verrouillage', label: 'Verrouillage' }
			},
			{
				title: 'Contrôler les données (administrateurs)',
				text: 'L’accueil signale les anomalies. Réglages > Cohérence des écritures les explique et permet d’envoyer le rapport au mainteneur. « Contrôler les fichiers » cherche les justificatifs perdus, modifiés ou que plus rien ne réclame (sur un stockage distant, un échantillon de contenus est relu).',
				link: { href: '/reglages/controles', label: 'Cohérence des écritures' }
			},
			{
				title: 'Regarder où va l’année',
				text: 'Ouvrez « Budget » : l’atterrissage et la trésorerie disent s’il faut agir.',
				link: { href: '/budget', label: 'Ouvrir le budget' }
			}
		]
	},
	{
		slug: 'budget',
		title: 'Budget et trésorerie',
		about: 'Prévoir l’année, suivre où elle en est, voir où elle devrait finir.',
		sections: [
			{
				title: 'Les trois pages',
				points: [
					'« Budget » : d’après la comptabilité, réalisé, reste prévu et atterrissage (le résultat attendu au 31 décembre).',
					'« Trésorerie prévue » : d’après la banque, l’argent disponible et les années comparées.',
					'« Détail et saisie » : le montant prévu de chaque poste.'
				],
				link: { href: '/budget', label: 'Ouvrir le budget' }
			},
			{
				title: 'Le poids des emprunts',
				text: 'Avec des emprunts saisis, « Budget » montre pour l’année en cours « Ce que pèsent les emprunts » : le capital restant dû, les échéances de l’année, la part de 100 € gagnés qui les rembourse, et le nombre d’années qu’il faudrait pour tout rembourser avec ce que l’activité laisse.'
			},
			{
				title: 'Préparer le budget',
				steps: [
					'« Détail et saisie » : un montant par poste, les dépenses en négatif.',
					'« Enregistrer le budget ».',
					'Pour l’an prochain, « Pré-remplir … avec l’atterrissage » puis ajustez.',
					'Les achats prévus se notent dans l’onglet « Investissements », les effectifs et tarifs dans « Hypothèses ». Chaque année a ses hypothèses : choisissez l’année, puis « Reprendre les hypothèses de l’année précédente » pour préparer le budget suivant sans toucher à l’ancien. Un budget validé garde une copie des siennes.',
					'Après le vote : l’onglet « Versions » fige le budget avec sa date.'
				],
				link: { href: '/budget/detail', label: 'Saisir le budget', write: true }
			},
			{
				title: 'Suivre les ventes par activité',
				text: '« Regroupements de ventes » > « Regrouper les comptes » (un même nom fait une même ligne), puis « Saisir le budget » des ventes.',
				link: { href: '/budget/activites', label: 'Regroupements de ventes' }
			},
			{
				title: 'Comprendre un écart',
				points: [
					'Une dépense mal classée se corrige sur la dépense.',
					'Des factures ou des opérations non saisies faussent le réalisé : traitez-les d’abord.',
					'Le reste prévu s’estime d’après les années passées, sinon d’après le budget.',
					'Une estimation fausse (remboursement exceptionnel de l’an passé, par exemple) se corrige : sur « Budget » ou « Reste prévu », touchez le montant du poste. La page montre comment le reste proposé est calculé : les opérations des années passées reprises, ou le budget, ou les écritures déjà passées. Indiquez le montant à retenir et, si vous voulez, le motif (« assurance payée en juin pour toute l’année »), puis « Valider » : vous revenez au même endroit de la liste. « Reprendre le calcul proposé » annule la correction.'
				]
			}
		]
	},
	{
		slug: 'cloture',
		title: 'La fin de l’année',
		about: 'Préparer les comptes, les faire valider, clôturer.',
		sections: [
			{
				title: 'Avant tout',
				steps: [
					'Saisissez toutes les factures de l’année, importez le dernier relevé, comptez la caisse au dernier jour.',
					'Passez chaque mois en revue et faites-les verrouiller par un administrateur.'
				]
			},
			{
				title: 'Les écritures de fin d’année',
				text: 'Toutes depuis « Comptabilité » (administrateurs). Le cabinet dit lesquelles s’appliquent à vous.',
				points: [
					'Dotations : l’usure du matériel de l’inventaire.',
					'Intérêts courus : les intérêts d’emprunt de l’année non encore prélevés.',
					'Subventions d’investissement : la part d’une aide à compter en produit cette année (voir plus bas).',
					'Régularisations : produits encaissés d’avance et bons cadeaux.',
					'Opérations diverses : charge payée d’avance, facture pas encore reçue, affectation de l’excédent…'
				],
				link: { href: '/exports', label: 'Ouvrir la comptabilité' }
			},
			{
				title: 'Suivre une subvention d’investissement',
				text: 'Une aide reçue pour acheter du matériel n’est pas un produit de l’année : elle est reprise peu à peu, au rythme de l’usure du matériel. Une aide au fonctionnement, elle, se classe en « Subventions » et n’a pas de fiche. La décision du financeur dit laquelle c’est : gardez-la dans « Conventions ».',
				steps: [
					'Sur l’opération bancaire, classez l’aide en « Subvention d’investissement reçue ».',
					'Puis « Rattacher à une subvention » > « Créer la fiche de cette subvention ». La fiche ne passe aucune écriture.',
					'Sur la fiche, « Rattacher le matériel » : cochez les biens payés par cette aide. Leur date et leur durée donnent la reprise. S’ils ne sont pas à l’inventaire, « Modifier la subvention » : date de mise en service (pas celle du virement) et durée.',
					'Aide plus ancienne que ce logiciel : indiquez ce qui est « Déjà repris » d’après le tableau du cabinet.',
					'En fin d’année, « Comptabiliser la reprise », une fois toutes les subventions du compte 131 dans la liste.'
				],
				points: [
					'Une erreur ? « Modifier la subvention », où se trouve aussi « Supprimer ». Si la reprise de l’année est déjà passée, annulez-la d’abord.',
					'Le bien est vendu ou jeté avant la fin : voyez avec le cabinet l’écriture du reste à reprendre.'
				],
				link: { href: '/exports/subventions', label: 'Subventions d’investissement' }
			},
			{
				title: 'Envoyer au cabinet comptable',
				steps: [
					'« Comptabilité » > choisissez l’exercice > « Télécharger l’archive complète » : écritures, inventaire des immobilisations (Excel), opérations bancaires et justificatifs.',
					'La page rappelle combien d’écritures ont été saisies depuis le dernier envoi.',
					'Le cabinet peut aussi recevoir un accès avec le modèle « Cabinet comptable » (lecture seule).'
				],
				link: { href: '/exports', label: 'Ouvrir la comptabilité' }
			},
			{
				title: 'Clôturer',
				steps: [
					'« Comptabilité » > « Clôture » (administrateurs) : les étapes sont dans l’ordre, de la saisie au verrouillage. Suivez « Prochaine étape » et « Traiter » chaque point.',
					'« À faire » bloque la clôture ; « À vérifier » (régularisations, subventions, biens sans compte, caisse passée sous zéro, virements internes en route, chèques en attente, comptes au sens inhabituel) peut rester vide si l’association n’en a pas ; « Pour mémoire » rappelle les écritures diverses.',
					'La clôture attend aussi que le résultat de l’année précédente soit affecté (voté par l’assemblée générale) et que le compte d’attente 471 soit soldé.',
					'Enregistrez la validation du cabinet : date et nom.',
					'Tapez l’exercice pour confirmer, puis « Clôturer l’exercice ».',
					'La clôture est définitive. Une erreur découverte ensuite se corrige dans l’exercice suivant.'
				]
			},
			{
				title: 'Après la clôture',
				text: 'Le résultat est reporté au premier jour du nouvel exercice. Après l’assemblée générale, son affectation se saisit en opération diverse. Les années anciennes peuvent être mises à l’écart dans les archives (Réglages > « Copie des années passées »).'
			}
		]
	},
	{
		slug: 'association',
		title: 'Contacts, conventions, matériel et emprunts',
		about: 'Les fiches qui accompagnent les comptes.',
		sections: [
			{
				title: 'Contacts',
				text: 'Clients, fournisseurs, adhérents, financeurs et prêteurs. Une même organisation n’est saisie qu’une fois : sa fiche affiche ses « Rôles » d’après ce qui est enregistré (dépenses, factures, cotisations, convention, financeur du budget, emprunt). « Ajouter un contact », ou créez-le au moment de saisir une dépense, une facture ou un emprunt. À l’enregistrement, un message prévient si un contact porte le même nom écrit autrement, ou le même SIRET : c’est peut-être la même organisation. Pour l’« Organisme » d’une convention, les contacts déjà financeurs ou prêteurs sont proposés en premier, avec la mention « financeur ».',
				link: { href: '/repertoire', label: 'Contacts' }
			},
			{
				title: 'Conventions',
				steps: [
					'« Ajouter une convention » : organisme, montant, dates, compte rendu à remettre.',
					'Déposez les documents et rattachez les opérations de banque qu’elle explique.',
					'L’accueil rappelle les échéances ; « Solder » arrête les rappels.'
				],
				link: { href: '/conventions', label: 'Conventions' }
			},
			{
				title: 'Matériel',
				points: [
					'« Ajouter du matériel », avec sa photo, ses valeurs et ses documents. Le prix d’achat se note sur la fiche (« Ajouter un achat » ou « Partir d’une facture ») ; une facture de plusieurs articles se partage entre leurs fiches. Une réparation ou un entretien est une charge : elle se note au journal de la fiche, avec sa facture, et n’entre pas dans la valeur. L’onglet « Valeurs » est la vue du cabinet (amortissements, exports).',
					'« Planifier une maintenance » : rappelée 30 jours avant ; une fois faite, « Fait ». « Cocher d’un coup tout un parc, un ensemble ou une famille » évite de cocher les matériels un par un ; vous pouvez ensuite en décocher.',
					'« Ajouter au journal » : réparation, contrôle, mise au rebut ou vente. La fiche d’où vous venez est cochée ; cochez d’autres matériels si la ligne les concerne aussi (le coût et la facture ne se notent que pour un seul).',
					'Chaque matériel a un numéro d’identification, donné à la création ; le nom est facultatif (utile pour un bateau).',
					'« Étiquette QR » : à imprimer et à coller. Le scanner ouvre la fiche pour l’équipe ; toute autre personne arrive sur une page restreinte (nom, numéro, famille) où elle signale un problème (goupille à changer, voile déchirée…).',
					'« Signalements » : la pastille du menu les compte. Planifiez une maintenance (le signalement est alors clos), notez « C’est traité » ou « Écarter ».',
					'« Valeurs » > « Export pour le cabinet » : le classeur Excel de l’inventaire pour le bilan, avec ce qui a été ajouté (vert) et sorti ou mis au rebut (rouge). « Rapprocher avec le cabinet » y ajoute les numéros de leur registre : chargez leur fichier, indiquez les colonnes par leur lettre, vérifiez les correspondances proposées.',
					'« Familles et parcs » : ranger le matériel. Le tableau compte les fiches ; renseignez le « Type d’élément » (coque, voile, remorque…) pour voir, sous chaque nombre, combien il y a de chaque. Le matériel d’une famille hors de tout parc apparaît sur la ligne « Autres, sans parc ». Une famille sans parc liste directement les fiches qui y sont rangées. Une valeur qui couvre plusieurs fiches est partagée à parts égales : « Répartir » (sur la fiche) ou « Modifier la répartition » (sur la valeur) permet de donner à chacune son montant, le total restant celui de la facture. Un coût noté au journal pour plusieurs fiches se partage de la même façon. Une fiche qui compte plusieurs articles se sépare en une fiche par article : sur la fiche, « Séparer en N fiches » (la première garde le journal, les documents et le numéro d’identification ; la valeur d’achat est partagée entre toutes). Pour ranger du matériel existant dans un parc (ou une famille), ouvrez-le puis « Rattacher du matériel existant » (la page s’ouvre d’elle-même à la création d’un parc) : cochez les fiches ; celles qui sont déjà dans un ensemble ne sont pas proposées, elles suivent leur ensemble.',
					'« Ensembles » : un ensemble regroupe des équipements sous un nom (une coque et ses voiles, par exemple) sans rien changer à leurs fiches : chaque équipement garde son journal, ses documents, ses valeurs et son étiquette, et l’ensemble en additionne les chiffres (nombre, valeur d’achat, valeur actuelle, opérations à faire). Pour en créer un : sur la fiche d’un équipement, « Mettre dans un ensemble », puis « Créer un nouvel ensemble avec ce matériel » ; ou « Créer un ensemble » sur la page d’un parc ou d’une famille, ou sur le graphe. Sans nom, l’ensemble prend celui des équipements, à renommer ensuite. Un ensemble peut contenir d’autres ensembles, sur trois niveaux au plus. Sa page permet d’ajouter des équipements existants, d’en créer, de créer un sous-ensemble ou de le modifier (nom, rangement) ; « Dégrouper » supprime le regroupement mais laisse les équipements où ils sont. Le contenu d’un ensemble suit sa famille et son parc.',
					'« Coûts rattachés » : mettre tout ou une partie d’une dépense sur du matériel, un ensemble, un parc ou une famille, pour savoir ce que coûte chaque chose. Rien ne change en comptabilité : c’est un suivi. Sur la page d’une dépense, la carte « Rattachement au matériel » liste chaque ligne à rattacher (« n lignes sur m rattachées ») avec son état (À rattacher, Reste X, Rattachée) et un bouton « Rattacher » : une ligne d’immobilisation ouvre le formulaire de valeur, une ligne de nature cochée « Peut être rattachée à du matériel » ouvre le rattachement (réglages des catégories : carburant, fournitures, entretien, réparation… ; les achats qui deviennent une valeur d’inventaire gardent leur propre circuit, « Valeurs »). Inversement, sur une fiche, un ensemble, un parc ou une famille, « Rattacher une dépense » propose les dépenses et les débits bancaires sans dépense qui ont encore un reste. On choisit la cible dans une liste avec recherche, qui propose d’abord le matériel existant (« Vous ne le trouvez pas ? Créer un équipement » en crée un et revient au formulaire), puis le montant (par défaut le montant de la ligne, dans la limite du reste) ; « Enregistrer et passer à la ligne suivante » enchaîne les lignes sans revenir à la dépense ; si la cible regroupe plusieurs équipements, le montant est réparti à parts égales ou au prorata de leur valeur, puis « Ajuster la répartition » permet de corriger chaque part à la main. Pour viser plusieurs matériels sans ensemble ni parc, choisissez « Sélection » dans « Rattacher à » et cochez-les (avec recherche, ou d’un coup tout un parc, un ensemble ou une famille) ; dans « Ajuster la répartition », « Ajouter du matériel » en ajoute à un rattachement existant (le montant est alors réparti de nouveau à parts égales, puis on ajuste), et une part mise à 0 retire un matériel de la sélection. Enregistrer ou supprimer un rattachement ramène à la page d’où l’on vient, par exemple la dépense. La liste des dépenses a une colonne « Rattachée à » : les matériels, ensembles, parcs ou familles de leurs coûts rattachés, valeurs et lignes de journal. La recherche de cette liste trouve aussi ces noms. Sur la page d’une dépense, une ligne déjà rattachée a un bouton « Modifier » : il ouvre la valeur d’inventaire (immobilisation) ou le coût rattaché (charge) ; les noms de matériel, eux, ouvrent leur fiche. La répartition est figée : si le contenu de la cible change ensuite (un équipement arrive ou part), les montants ne bougent pas ; « Modifier » les répartit de nouveau quand vous le souhaitez. Une dépense qui mêle une immobilisation (les voiles, qui deviennent une valeur d’inventaire) et des charges (accastillage, fournitures) se ventile d’abord en lignes : seules les lignes de nature « rattachable » s’affectent ici. Ce que le journal d’une fiche a déjà pris de la même dépense (le coût d’une réparation) est déduit du reste, pour ne jamais compter deux fois. Quand une dépense est découpée en plusieurs lignes, « Nouvelle fiche » ou « Rattacher à une fiche existante » rappellent le détail du découpage : le montant proposé est celui des lignes d’immobilisation, et « Reprendre ce montant » permet de prendre celui d’une autre ligne. Sur le formulaire d’une valeur, la liste « Cocher d’un coup tout un parc, un ensemble ou une famille » (avec recherche) coche d’un coup tous les équipements de ce parc, de cet ensemble ou de cette famille ; les équipements se cochent aussi un à un, avec le filtre. Le « Regroupement » est une simple étiquette libre de la valeur. « Coûts par exercice » donne, pour un exercice, le coût d’achat, la valeur nette après amortissement et les frais de l’exercice (dépenses rattachées et coûts notés au journal des fiches) de chaque famille, parc, ensemble et équipement, chaque ligne additionnant ce qui est en dessous ; un frais est daté du début de la période de service de la dépense, à défaut de sa facture ; un tableau de contrôle par compte compare ce qui a été dépensé, rattaché et ce qui reste à rattacher. Les parts d’une dépense annulée ne comptent plus, et on ne peut pas réduire une nature de dépense en dessous de ce qui est déjà rattaché.',
					'« Graphe » : tout l’inventaire d’un coup d’œil, de l’établissement aux équipements, avec ce qui est en retard. Les familles sont repliées à l’ouverture : ouvrez-les une à une (›) ou tout d’un coup avec « Afficher jusqu’aux… ». Faites glisser le fond du graphe avec la souris pour vous y déplacer ; « Plein écran » l’agrandit. Le matériel sorti du parc est masqué : cochez « Afficher aussi le matériel sorti du parc » pour le voir. Touchez un élément pour ses chiffres, sa fiche ou sa modification, ou pour ajouter une famille, un parc, un ensemble ou un équipement à cet endroit : à l’enregistrement vous revenez au graphe, tel que vous l’aviez laissé. « Réorganiser » (accès complet) déplace un parc, un ensemble ou un équipement en le glissant sur sa nouvelle place, ou par « Déplacer vers… » sur téléphone ; ce qui bouge est en jaune et rien n’est enregistré avant « Appliquer ».'
				],
				link: { href: '/inventaire', label: 'Inventaire' }
			},
			{
				title: 'Emprunts',
				steps: [
					'« Ajouter un emprunt » : montant, taux, durée et date de la première échéance, d’après le contrat.',
					'Prêt versé en plusieurs fois : « Déblocages », une ligne par somme reçue.',
					'Les échéances à venir se calculent. Avec le tableau du prêteur, saisissez plutôt ses montants sur la page des échéances : ils font foi.'
				],
				link: { href: '/emprunts', label: 'Emprunts' }
			},
			{
				title: 'Suivre les emprunts',
				text: 'La page « Emprunts » donne le capital restant dû, les échéances des cinq prochaines années (capital et intérêts) et ce qui restera dû à la fin de chaque année. Un prêt qui n’est pas encore versé en entier a des échéances provisoires.',
				link: { href: '/emprunts', label: 'Emprunts' }
			}
		]
	},
	{
		slug: 'adherents-courriels',
		title: 'Contacts et courriels',
		about:
			'Toutes les personnes et structures avec qui l’association est en relation, et les courriels envoyés à plusieurs personnes.',
		sections: [
			{
				title: 'Une seule liste de contacts',
				text: 'L’application « Contacts » réunit les adhérents, les clients, les fournisseurs, les partenaires et les donateurs. Chaque contact porte des étiquettes : c’est ce qu’il est pour l’association, et un même contact peut en porter plusieurs.',
				points: [
					'Les boutons du haut montrent une partie de la liste : « Adhérents à jour », « Anciens adhérents », « Fournisseurs »… Un second clic ou « Tous » enlève le filtre. La recherche porte sur le nom, le courriel, le téléphone et la ville.',
					'« Plus de filtres » ajoute des critères plus fins, comme pour une audience de courriel. Il faut remplir tous les critères ; dans un critère, une seule des valeurs cochées suffit. « Situation au » donne le jour où l’on juge les états et les années « en cours » ou « précédente ».',
					'« Ajouter un contact » : une personne ou une structure (école, entreprise, avec sa personne référente), et ses étiquettes.',
					'Pour proposer un contact dans les dépenses, cochez l’étiquette « Fournisseur » ; pour les devis et factures, « Client ». Cela se change ensuite par « Modifier la fiche ».',
					'Le nom sur les factures peut différer du nom de la personne : il se change dans « Modifier la fiche ».'
				],
				link: { href: '/repertoire', label: 'Contacts' }
			},
			{
				title: 'Réunir les fiches en double',
				text: 'Une personne pouvait avoir deux fiches : une dans le registre des adhérents, une pour ses factures. Un bandeau de la liste les signale.',
				points: [
					'« Réunir les fiches » montre les fiches de même nom, deux par deux. Celles qui ont aussi la même adresse e-mail se réunissent en une fois ; les autres se vérifient une par une.',
					'Rien n’est supprimé : les factures, dépenses et cotisations restent, elles se lisent sur une seule fiche.',
					'En cas d’erreur, « Ce n’est pas la même personne ? », dans le cadre « Facturation » de la fiche, rend les deux fiches.'
				],
				link: { href: '/repertoire/doublons', label: 'Fiches en double', write: true }
			},
			{
				title: 'Cotisations et licences',
				text: 'Une personne est reconnue par son nom et sa date de naissance, jamais par son adresse : une famille peut partager une adresse sans que ses membres soient confondus. Tout fonctionne par année : on regarde qui a pris une cotisation ou une licence pour une année donnée.',
				points: [
					'« À jour » dépend des règles de validité (« Régler les dates de validité des cotisations et licences », dans les filtres) : début et fin de la cotisation et de la licence (par exemple jusqu’au 31 décembre), et un délai de grâce, à zéro par défaut.',
					'Les clients non adhérents : critères « A acheté » et « N’a pas de cotisation », pour la même année. La marque bienfaiteur·rice se pose à la main sur la fiche.',
					'« Regrouper en foyer » relie les personnes qui partagent une adresse : leur facturation et leurs messages passent par la même personne payeuse.',
					'Un titre ajouté à la main (« Ajouter une cotisation ou licence ») n’est jamais écrasé par un import.'
				],
				link: { href: '/operations/cotisations', label: 'Cotisations' }
			},
			{
				title: 'Importer depuis OuiRésa',
				steps: [
					'« Importer depuis OuiRésa » (administrateurs) : déposez la liste des clients, les titres achetés (cotisations et licences) et les commandes d’une année.',
					'Lisez l’analyse : personnes et titres nouveaux, titres à classer (cotisation, licence ou autre), lignes à vérifier ou exclues. Rien n’est enregistré à ce stade.',
					'« Importer » enregistre. Refaire l’import avec les mêmes fichiers ne crée aucun doublon, n’écrase pas ce que vous avez corrigé à la main et ne touche jamais aux désinscriptions.',
					'Remontez année par année : 2024, 2025, puis chaque nouvelle année.'
				],
				link: { href: '/adherents/importer', label: 'Importer', write: true }
			},
			{
				title: 'Envoyer un courriel à plusieurs personnes',
				text: 'Application « Communication », onglet « Envois ». Chaque message se prépare en trois étapes : le public, le message, l’envoi. Toute personne qui a l’accès complet à l’application peut envoyer (les profils en lecture seule consultent les envois sans pouvoir écrire).',
				steps: [
					'« Nouveau message », puis « Choisir le public » : cochez une ou plusieurs listes de diffusion ou audiences (elles se créent dans les onglets « Listes » et « Audiences »). Une adresse partagée par une famille ne reçoit qu’un message.',
					'« Vérifier les adresses » : parcourez la liste. Retirez à la main celles qu’il ne faut pas, ajoutez une personne ou une adresse, mettez de côté une adresse douteuse avec son motif. Cela ne change pas l’audience. Terminez par « J’ai vérifié les adresses ».',
					'« Modifier le message » : l’expéditeur (l’adresse affichée, à choisir parmi celles que vous avez le droit d’utiliser), l’objet, le texte d’aperçu et le message. Le message s’écrit directement avec sa mise en forme (mode « Visuel » : sélectionnez du texte puis Titre, Gras, Italique, Liste, Lien, Bouton, Encadré ou Citation ; un clic sur un bouton change son texte et son adresse) ou en Markdown (mode « Markdown », pour qui préfère). Les deux modes écrivent le même texte, le HTML n’est pas accepté, et l’aperçu se met à jour pendant la saisie. Les boutons « Mode clair » / « Mode sombre » au-dessus de l’aperçu montrent le message dans une messagerie en mode sombre (les couleurs du fond, du texte, des liens et des boutons y sont adaptées). Sans JavaScript, seul le mode Markdown est proposé.',
					'« Envoyer un test » : à votre adresse ou à une autre de votre choix, avant tout envoi. Le test ne désinscrit personne et ne compte pas dans les envois.',
					'« Envoyer… » : la page liste ce qui manque encore. Au-delà de 20 destinataires (réglable, 0 pour ne jamais le demander), la page demande de ressaisir votre mot de passe : un envoi de masse ne se rattrape pas. L’envoi se fait par petits paquets, à un rythme réglé pour ne pas être pris pour du courrier indésirable.'
				],
				points: [
					'Le prénom n’est mis dans « Bonjour » que pour un adulte seul sur l’adresse ; sinon le message dit simplement « Bonjour ».',
					'Un message envoyé ne se modifie plus : « Dupliquer » en prépare un nouveau.',
					'Pendant l’envoi, « Suspendre », « Reprendre » ou « Annuler ». Si trop de messages reviennent en erreur, ou si le serveur refuse le mot de passe de l’expéditeur, l’envoi se met en pause tout seul.',
					'Chaque message porte un lien de désinscription. La désinscription appartient à l’adresse : elle vaut pour toutes les personnes qui la partagent, et seule l’équipe, avec un motif écrit, peut réinscrire.'
				],
				link: { href: '/communication', label: 'Communication' }
			},
			{
				title: 'Listes de diffusion',
				text: 'Une liste contient les personnes que vous choisissez une par une : le bureau, le conseil d’administration, les bénévoles d’une fête.',
				steps: [
					'Onglet « Listes », « Nouvelle liste » : donnez-lui un nom.',
					'Cherchez des contacts et ajoutez-les, ou écrivez simplement des adresses, une par ligne. Une adresse n’a pas besoin d’être dans les contacts.',
					'« Écrire à cette liste » prépare un message dont le public est déjà choisi.'
				],
				points: [
					'« Ajouter des membres » et « Retirer » changent la liste ; les messages déjà envoyés ne changent pas.',
					'Quand l’adresse d’un contact change, la liste suit : elle garde la personne, pas l’adresse.',
					'Une liste sert aussi de critère dans une audience ou dans la liste des contacts.'
				],
				link: { href: '/communication/listes', label: 'Listes' }
			},
			{
				title: 'Audiences et adresses',
				points: [
					'Une audience est une règle que vous composez : « Nouvelle audience », puis « Ajouter un critère » (cotisation, licence, achat, personne, liste de diffusion, utilisateur). Il faut remplir tous les critères ; dans un critère, une seule des valeurs cochées suffit. Les types proposés sont ceux de vos données. Le nombre d’adresses s’affiche pendant la saisie, et la règle est recalculée pour chaque message.',
					'L’année peut être fixe ou suivre le calendrier. Pour relancer en début d’année : « A une cotisation », année précédente, et « N’a pas de cotisation », année en cours. Importez d’abord les derniers titres, sinon vous relanceriez des personnes déjà réinscrites.',
					'Pour les clients qui ne font que louer : « A acheté » avec « location » dans « Nom du produit contenant », et « N’a pas de cotisation », pour la même année.',
					'« Adresses » liste les adresses qui ne reçoivent rien : mises de côté, douteuses, en erreur, désinscrites. « Modifier » corrige une adresse mal écrite dans la fiche des personnes qui l’utilisent et dans les messages pas encore envoyés, et un import ne remet pas l’ancienne ; « Déclarer bonne » remet une adresse en service ; « Enregistrer une désinscription » note une demande reçue par téléphone.',
					'Une adresse est vérifiée gratuitement : forme, faute de frappe probable, adresse de club, domaine sans messagerie, adresse inventée (« blabla », « azerty »), adresse partagée par au moins cinq noms de famille. « Vérifier toutes les adresses » relance ces contrôles sur tout le registre ; un import les relance aussi, sauf celui des domaines. « À contrôler » liste à part les adresses à une lettre près du nom de la personne : elles reçoivent les messages, jusqu’à ce que vous les corrigiez ou les déclariez bonnes. Les doutes sont affichés, jamais cachés.'
				],
				link: { href: '/communication/audiences', label: 'Audiences' }
			},
			{
				title: 'Réglages du courriel',
				text: 'Réglages, Communication : couleurs et signature du message, logo en blanc sur le bandeau (case à cocher ; les traits foncés d’un logo PNG deviennent blancs pour se lire sur la couleur), adresse de réponse, adresses d’expédition (plusieurs, une par défaut ; voir « Une adresse d’expédition par service ») et « Contrôler le domaine d’envoi » (vérifie dans le DNS le SPF, le DKIM, le DMARC et la réception des réponses, et dit quoi corriger), cadence d’envoi (durée d’un paquet, pause entre deux messages, plafond par heure et par jour selon l’hébergeur), seuil d’erreurs qui met l’envoi en pause, test obligatoire avant envoi, nombre de destinataires au-delà duquel le mot de passe est redemandé (au lancement et à la reprise d’un envoi suspendu). La page donne aussi l’adresse à programmer dans la tâche planifiée de l’hébergeur pour que l’envoi continue sans que personne ne garde la page ouverte.',
				link: { href: '/reglages/communication', label: 'Réglages Communication', write: true }
			},
			{
				title: 'Une adresse d’expédition par service',
				text: 'Réservé aux administrateurs : Réglages, Communication, « Adresses d’expédition ».',
				steps: [
					'« Ajouter une adresse », ou cliquez sur le nom d’une adresse pour la modifier.',
					'« Mot de passe de la boîte » : celui de cette adresse chez l’hébergeur. Il est vérifié auprès du serveur, puis gardé chiffré et jamais réaffiché. Sans lui, l’adresse passe par le compte des réglages E-mail, et le serveur doit accepter d’écrire en son nom.',
					'« Qui peut l’utiliser » : toute personne qui a l’accès complet à Communication, ou « Seulement les personnes cochées ». Un administrateur doit être coché lui aussi.',
					'« Enregistrer », puis envoyez un test depuis un message avec cette adresse.'
				],
				points: [
					'Une personne non autorisée peut corriger le texte d’un message préparé avec cette adresse, mais ni l’envoyer, ni le tester, ni reprendre son envoi.',
					'Si le mot de passe change chez l’hébergeur, changez-le aussi ici : les envois en cours se mettent en pause, puis « Reprendre » les termine.',
					'Les invitations et les mots de passe oubliés partent toujours du compte des réglages E-mail.'
				],
				link: { href: '/reglages/communication', label: 'Réglages Communication', write: true }
			}
		]
	},
	{
		slug: 'temps',
		title: 'Le temps de travail',
		about:
			'Module facultatif : prévoir l’année de l’équipe, noter les heures faites, suivre les écarts.',
		sections: [
			{
				title: 'Qui fait quoi',
				points: [
					'La direction (ou un administrateur) ajoute les personnes, prévoit l’année et corrige tout.',
					'Chaque salarié saisit ses heures dans l’application « Mes heures » : à l’ouverture, la journée du jour avec le prévu, puis les vues semaine et mois, ce qui reste à faire et l’écart au prévu.',
					'Dans « Équipe », l’onglet « Temps de travail » est celui de la direction : le planning de l’année et un bandeau rouge pour les personnes en retard de saisie.',
					'Les membres du bureau consultent tout et peuvent déclarer des heures supplémentaires.',
					'Les droits se règlent dans « Temps de travail » > « Qui voit quoi » (administrateurs).'
				]
			},
			{
				title: 'Démarrer',
				steps: [
					'Réglages > Modules : activez le temps de travail.',
					'« Équipe » > « Personnes » > « Ajouter avec un contrat » : son nom, son compte s’il y en a un, et son contrat.',
					'La « Période des congés » est celle de la convention (du 1er juin au 31 mai) ; choisissez l’année civile ou scolaire si le contrat le prévoit. Pour en changer : « Personnes », la personne, puis « Modifier » sur le contrat (un renouvellement est un nouveau contrat : donnez une fin à l’ancien, puis « Ajouter un contrat » ; une personne qui avait quitté l’équipe y revient alors).',
					'« Jours travaillés par semaine » : 5 (lundi au vendredi) ou 6 (jusqu’au samedi). Les congés se comptent dans les mêmes jours : 25 sur 5 jours, 30 sur 6, valeur proposée si le champ « Jours de congés » reste vide ; vous pouvez la modifier.',
					'Les congés d’avant n’ont pas tous été saisis ? « Personnes », la personne, « Modifier la fiche » > « Solde de congés repris » : le solde du bulletin de paie et sa date, par exemple -9 au 31 décembre. Les congés pris jusqu’à cette date ne sont plus décomptés. Au dernier jour de la période des congés, ce solde s’ajoute aux jours de la période suivante. Il ne passe pas de lui-même d’une année à l’autre : reprenez-le à chaque fin de période.',
					'Pour un salarié qui ne doit rien voir d’autre, invitez-le avec le profil « Salarié ».',
					'« Planifier » : une semaine type appliquée à une période. Recommencez pour chaque saison.'
				],
				link: { href: '/reglages/modules', label: 'Modules' }
			},
			{
				title: 'Saisir ses heures',
				steps: [
					'Application « Mes heures » : la page « Aujourd’hui » montre le prévu du jour ; tapez les heures faites (ou choisissez une absence) puis « Enregistrer ma journée ». Les onglets « Semaine » et « Mois » ouvrent le calendrier ; en vue mois, le sélecteur du haut change de mois (le détail de l’année se lit dans les chiffres sous le calendrier).',
					'« Régler le rappel » : une notification du navigateur arrive en fin de journée si la journée n’est pas saisie. Elle ne part ni les jours de congé ou d’absence, ni les jours sans travail prévu, et chacun peut la désactiver. Cliquez « Activer les notifications » sur chaque appareil voulu (le navigateur demande son accord) ; « Envoyer un test » vérifie que tout fonctionne. Sur iPhone, ajoutez d’abord l’application à l’écran d’accueil.',
					'Administrateurs : « Réglages » > « Rappels du soir » donne la commande à planifier chaque soir sur l’hébergement (Tâches Cron d’o2switch). Cette même tâche déclenche la sauvegarde du jour quand personne n’a ouvert l’application.',
					'Tapez directement dans la case du jour : des heures (7, 7h30 ou 7,5), ou une lettre : C congé, M maladie, F férié ou repos, A autre absence. En semaine et sur téléphone, la liste à côté de la case propose les absences.',
					'« Enregistrer », en bas de l’écran. Tant que ce n’est pas fait, rien n’est compté.'
				]
			},
			{
				title: 'Lire le calendrier',
				points: [
					'Case pleine : heures réalisées, saisies par quelqu’un.',
					'Case orange en pointillés : journée passée à saisir. Elle reste vide exprès, pour que le prévu n’influence pas la saisie ; il ne devient jamais du réalisé tout seul.',
					'Case au contour clair : journée à venir, avec les heures prévues. Seule la direction les change ; un salarié peut y noter une absence.',
					'Vider une case d’un jour passé la remet « à saisir ».',
					'En vue semaine, « Saisi par … le … » dit qui a noté la journée et quand ; dans les autres vues, survolez la case.',
					'La direction voit aussi, sous la semaine, le reste de l’équipe et peut saisir pour chacun ; le bureau le consulte.'
				]
			},
			{
				title: 'Savoir où l’année va finir',
				text: '« Atterrissage au 31 décembre » additionne les heures faites et les heures prévues du reste de l’année, et dit s’il y en a de trop ou s’il en manque par rapport au forfait. Il change pendant que vous tapez, avant d’enregistrer : la direction peut ainsi ajuster les journées à venir et voir aussitôt l’effet. Une journée passée non saisie y compte pour ses heures prévues.'
			},
			{
				title: 'Lire les indicateurs',
				points: [
					'« Reste à faire » : le forfait de l’année moins les heures faites.',
					'« Écart au prévu » : sur les jours saisis seulement ; en plus ou en moins.',
					'« Jours à saisir » : journées passées, prévues et non notées.',
					'« Atterrissage au 31 décembre » : le total attendu et l’écart au forfait.',
					'« Points à vérifier » : durées maximales par jour, par semaine et sur douze semaines de la convention du sport. Le repos de 11 h et l’amplitude ne sont pas contrôlés.'
				]
			},
			{
				title: 'Maladie, apprentis et temps partiel',
				points: [
					'Un jour d’arrêt maladie n’est jamais à rattraper.',
					'Pour les heures supplémentaires, en heures modulées, il compte pour la durée moyenne du contrat (7 h à temps plein), quel qu’ait été l’horaire prévu.',
					'Un apprenti est limité à 8 h par jour ; un temps partiel modulé reste sous 35 h par semaine, à un tiers près de sa durée habituelle.'
				]
			},
			{
				title: 'Préparer les fiches navettes de paie',
				text: 'L’onglet « Paie » (direction seule) prépare, pour chaque personne et chaque mois, les éléments à donner au cabinet comptable. L’application n’envoie rien : c’est vous qui transmettez le PDF.',
				steps: [
					'La dernière semaine du mois, vérifiez que les heures passées sont saisies.',
					'Ouvrez la fiche : heures, dimanches et jours fériés travaillés, absences, heures supplémentaires et congés restants viennent du calendrier.',
					'« Primes, acompte, frais, observations » : complétez ce que le calendrier ne sait pas. La page rappelle quoi préciser au cabinet pour une entrée, une sortie, un arrêt, une autre absence, un dimanche ou un férié travaillé.',
					'« Valider la fiche » : elle est figée. « Télécharger la fiche (PDF) », ou « Télécharger toutes les fiches (PDF) » pour le mois, puis transmettez au cabinet. Avant la validation, le PDF porte la mention « Brouillon ».',
					'Si une journée change ensuite, la fiche du mois suivant porte la ligne « À régulariser », même quand le contrat est terminé. « Reprendre la fiche » la rend de nouveau modifiable.'
				],
				link: { href: '/temps/paie', label: 'Paie', write: true }
			},
			{
				title: 'Ajuster le reste de l’année',
				text: 'Quand les heures faites et prévues dépassent le forfait, la fiche l’annonce. « Ajuster le reste » montre mois par mois comment raccourcir les journées à venir, puis « Appliquer au prévisionnel ». Le passé et les congés ne bougent pas.'
			},
			{
				title: 'Heures supplémentaires',
				text: 'La direction ou un membre du bureau les déclare sur la fiche (« Heures supplémentaires »), avec la contrepartie : repos ou paiement.'
			}
		]
	},
	{
		slug: 'actions',
		title: 'Les actions de l’équipe et les projets',
		about: 'Module facultatif : qui fait quoi, pour quand, et si tout sera prêt pour un projet.',
		sections: [
			{
				title: 'L’idée',
				text: 'Une action a une seule personne responsable, une échéance et une durée estimée. L’intitulé et la durée estimée sont obligatoires : le reste se complète plus tard. Une action peut avoir des sous-actions, et des personnes « informées » qui la suivent sans la faire.',
				points: [
					'« Mon agenda » : ce que je fais cette semaine, ce qui est en retard, ce dont je suis informé·e. Rien des autres.',
					'« Agenda » : le mois de toute l’équipe, avec les jours fériés et les vacances scolaires des zones choisies. « Montrer » n’affiche que les projets, ou une seule nature d’action ; « Tout » revient à l’ensemble.',
					'« Agenda et temps » : placer les actions dans les journées.',
					'« Pilotage » : toutes les actions, à filtrer par situation, personne ou période. « Personnes sans compte » y montre à qui demander des nouvelles : le responsable du projet, ou la direction, note l’avancement à leur place.',
					'« Projets » : un groupe d’actions liées qui visent une même date (fête, assemblée générale, mise en ligne des offres), et ce qu’il reste à faire.'
				],
				link: { href: '/actions', label: 'Mon agenda' }
			},
			{
				title: 'Démarrer',
				steps: [
					'Réglages > Modules : cochez « Actions et projets ». Sur une installation déjà en service, le module arrive désactivé.',
					'Réglages > Utilisateurs : dans la ligne des actions, « Complet » pour la direction, « Saisie limitée » pour les salariés, « Lecture seule » pour qui consulte. Ce droit est distinct de celui des heures.',
					'« Personnes » > « Ajouter un bénévole », pour ceux qui n’ont pas de compte (sans le module Temps de travail : « Pilotage » > « Personnes »). Leur nom suffit ; une adresse e-mail permet de leur envoyer le résumé.'
				],
				link: { href: '/reglages/modules', label: 'Modules' }
			},
			{
				title: 'Créer et confier une action',
				steps: [
					'« Nouvelle action » : écrivez ce qu’il faut faire et la durée estimée (« 2 h », « 1 h 30 »). Ajoutez si possible l’échéance.',
					'La direction choisit le responsable. Elle est seule à confier une action à quelqu’un d’autre.',
					'Un salarié peut prendre lui-même une action sans responsable : « Je la prends ».',
					'Pour en confier plusieurs d’un coup : « Pilotage », cochez-les, choisissez la personne, puis « Confier ».'
				],
				link: { href: '/actions/nouvelle', label: 'Nouvelle action', write: true }
			},
			{
				title: 'Faire avancer une action',
				points: [
					'« Documents de départ » : une trame ou un exemple joint à l’action (PDF, image, Word, Excel, PowerPoint, LibreOffice). Téléchargez-le, puis complétez-le de votre côté. « Ajouter un document » en joint un, même quand l’action est faite : celles qui l’attendaient le voient aussi, comme ses sous-actions. Il suit les répétitions et la prochaine édition d’un projet.',
					'« C’est fait » : la date de réalisation, et une observation si besoin. Le temps passé est facultatif : il n’est vu que du responsable, de la personne qui le relaie et de la direction, et ne remplit jamais les heures travaillées.',
					'« Mettre en attente » : dites ce qu’on attend et quand relancer. L’action revient ce jour-là.',
					'« Matériel, dépendances » > « Attend la fin de » : une action peut en attendre plusieurs. Cherchez par titre, projet ou responsable ; seules les actions à faire sont proposées. La fiche dit lesquelles restent à finir et, dans l’autre sens, par qui l’action est « Attendue ». Quand elle est faite, l’application dit ce qui peut commencer ; si elle est annulée, l’action qui l’attendait le signale.',
					'« Annuler l’action » demande pourquoi. Pour une action répétée, vous choisissez de sauter cette fois ou d’arrêter la répétition.',
					'« Reporter l’échéance », ou « Déplacer » pour le travail d’une journée : l’application demande si l’action a déjà commencé, et combien de temps il reste. Pas commencée, elle change simplement de date. Commencée, elle reste notée en retard, et seul le temps restant prend de la place dans l’agenda. En cas d’erreur, la direction peut corriger la réponse.',
					'« En retard » et « risque de retard » se calculent tout seuls. Le motif est toujours écrit à côté.',
					'Un travail placé un jour d’absence, ou un reste à placer plus long que le temps libre avant l’échéance, est aussi un risque de retard.',
					'Le responsable n’a pas de compte ? Le responsable du projet, sinon la direction, note l’avancement à sa place. La fiche propose alors « Écrire à… » et « Noter une relance ».'
				]
			},
			{
				title: 'Répéter une action',
				text: 'Dans la fiche de l’action, « Répétition » : tous les jours, toutes les semaines, tous les mois, tous les 3 ou 6 mois, tous les ans, ou « Autre rythme… » (toutes les 2 semaines, par exemple). La suivante est créée quand celle-ci est faite ou sautée, à partir de l’échéance prévue.',
				points: [
					'« Quels jours de la semaine » : cochez-en un ou plusieurs, par exemple mardi et jeudi.',
					'« Quand dans le mois » : le même jour que l’échéance, ou le premier, le deuxième… ou le dernier mardi, jour ouvré ou jour du mois.',
					'« Répéter jusqu’au » arrête la répétition après cette date. Les prochaines échéances s’affichent sous le choix, avant d’enregistrer.',
					'Sans échéance indiquée, une action du « dernier mardi » ou du jeudi prend la première date qui convient.',
					'« Tous les jours » suit le planning d’un salarié : seulement les jours où des heures sont prévues. S’il part en congé, l’action l’attend à son retour ; confiez-la à quelqu’un d’autre si elle doit être faite entre-temps.',
					'Les sous-actions reviennent avec l’action, à la même distance de l’échéance. Si une action répétée en attend une autre, répétée elle aussi, la suivante attend la suivante.',
					'Les fois manquées ne s’accumulent pas : la suivante est la prochaine à venir, et son suivi dit combien n’ont pas été faites.',
					'Reporter une fois ne change pas le rythme : une réunion du lundi reportée au mercredi revient le lundi. Pour changer le rythme, modifiez les jours choisis dans « Répétition » ou, sans jour choisi, l’échéance.',
					'Une action de tous les jours ou de toutes les semaines déjà placée dans l’agenda y est replacée toute seule, aux mêmes jours de la semaine. Les fois suivantes s’affichent en pointillé et sont retirées du temps libre.'
				]
			},
			{
				title: 'Placer le travail dans les journées',
				text: 'Le temps libre d’un salarié est celui prévu ce jour-là à son planning, moins ce qui est déjà placé ou réservé. Un congé ou une absence compte pour zéro. Un bénévole n’a pas de contrat : sa charge s’affiche sans limite. Un salarié ne voit que ses propres journées, la direction voit tout le monde.',
				steps: [
					'« Agenda et temps » : la liste « À placer » range les actions en « À confier », « Confiées », « Sans date » et « Plus tard ».',
					'Glissez une action sur une journée. Au doigt, appuyez un instant avant de glisser. Sinon, « Placer », puis « Placer ici » sur le jour voulu.',
					'Une action sans responsable est confiée à la personne chez qui vous la déposez. Une action sans date prend ce jour pour échéance ; l’échéance suit ensuite le dernier jour placé, tant que personne ne la fixe.',
					'Pour déplacer un travail, glissez-le vers un autre jour. Si l’action a pu commencer (son jour est arrivé ou passé, ou elle est en cours), l’application demande où elle en est. Pour le retirer, déposez-le dans « À placer » ou choisissez ×.',
					'À côté de chaque salarié, « D’ici le… » compare ce qui reste à placer et les heures libres ; en rouge, il en manque.',
					'« À replacer » : la personne est absente ou n’a plus d’heures ce jour-là. Déplacez le travail, ou confiez l’action à quelqu’un d’autre.',
					'« Réserver du temps » (facultatif) : pour des cours ou de l’encadrement. Ce temps n’est plus proposé pour les actions ; les heures prévues ne changent pas.'
				],
				link: { href: '/actions/planning', label: 'Agenda et temps' }
			},
			{
				title: 'Préparer un projet',
				steps: [
					'« Projets » > « Nouveau projet » : partez d’un modèle ou d’un projet passé. Les échéances se calculent depuis la date ; celles déjà passées sont mises à aujourd’hui, sauf si vous décochez la case.',
					'Confiez les actions. Le responsable d’un projet peut proposer une personne, la direction valide.',
					'La direction marque « indispensables » les actions sans lesquelles le projet ne peut pas aboutir.',
					'Si la date change, l’application propose de décaler les échéances restantes et de refaire certaines actions déjà faites, comme une réservation.',
					'Après la date visée : « Clore le projet », avec ce qu’on garde et ce qu’on change. Ces notes reviennent pour la prochaine édition.'
				],
				points: [
					'« En danger » : une action indispensable est en retard ou finira trop tard.',
					'« À surveiller » : une action est à risque, sans responsable, sans date ou sans marge.',
					'Une action indispensable annulée par quelqu’un d’autre que la direction laisse le projet « À surveiller », jusqu’à ce que la direction choisisse « Le projet peut s’en passer ».',
					'« Dans les temps », puis « Prêt » quand toutes les actions d’avant sont faites.'
				],
				link: { href: '/actions/projets', label: 'Projets' }
			},
			{
				title: 'Confier une maintenance',
				text: 'Dans « Matériel », une maintenance planifiée se confie à quelqu’un depuis le planning des maintenances : elle devient une action. Une seule échéance, un seul « fait » : terminer l’action écrit au journal du matériel, et noter la maintenance faite dans l’inventaire termine l’action. Pour en changer la date, modifiez l’action.',
				points: [
					'Une action peut aussi partir du matériel : « Nouvelle action », nature « Maintenance », puis cochez un matériel, ou d’un coup tout un parc, un ensemble ou une famille.',
					'Quand un groupe est coché en entier et que l’action se répète, la suivante prend aussi le matériel ajouté entre-temps. Décocher un matériel du groupe arrête ce suivi.',
					'Fait en plusieurs fois ? Notez chaque matériel dans « Maintenances » : la fiche compte ceux déjà faits, et l’action se termine avec le dernier. « C’est fait », sur l’action, note tout ce qui reste.'
				]
			},
			{
				title: 'Le résumé de la semaine',
				text: 'Le lundi, chacun reçoit par e-mail ce qui est en retard, ce qui risque de l’être, ce qui est prévu dans la semaine, les actions qui viennent de lui être confiées ou retirées et celles qu’il suit. La direction y voit aussi les projets à surveiller. S’il n’y a rien à dire, rien ne part.',
				points: [
					'« Résumé de la semaine », dans « Mon agenda », montre le message et permet de ne plus le recevoir.',
					'Il faut un e-mail configuré et la tâche planifiée des courriels. Avec la seule tâche du soir, il part le lundi soir.'
				],
				link: { href: '/actions/resume', label: 'Résumé de la semaine' }
			},
			{
				title: 'Jours fériés et vacances scolaires',
				text: 'Un jour férié est nommé partout. Il compte comme travaillé si des heures y sont prévues au planning. Les vacances des zones A, B et C sont lues chaque mois dans le calendrier officiel ; un administrateur peut les relire tout de suite.',
				link: { href: '/reglages/vacances', label: 'Vacances scolaires', write: true }
			}
		]
	},
	{
		slug: 'administration',
		title: 'Administrer l’application',
		about: 'Pour les administrateurs : utilisateurs, sauvegardes, mises à jour.',
		sections: [
			{
				title: 'Utilisateurs et droits',
				text: 'Réglages > Utilisateurs > la personne : chaque application a un niveau : Complet, Saisie limitée (propose ou saisit sans rien modifier d’existant : accueil, salariés), Lecture seule ou Aucun. Les modèles (Accueil, Direction, Salarié…) ne font que préremplir le tableau. Retirez l’accès de qui quitte l’association.',
				link: { href: '/reglages/utilisateurs', label: 'Utilisateurs' }
			},
			{
				title: 'Sauvegardes',
				points: [
					'Automatique à la première visite quand la dernière a plus de 24 heures (ou par la tâche du soir) ; « Sauvegarder maintenant » avant une opération délicate. Un e-mail prévient les administrateurs si elle ne fonctionne plus. Les 30 dernières sont gardées, sur le serveur comme sur S3 ou Drive (les plus anciennes vont à la corbeille de Drive, effacées par Google après 30 jours).',
					'Le fichier téléchargé contient aussi les justificatifs et les photos : il suffit à tout reconstruire ailleurs.',
					'La restauration ne redépose que les fichiers absents : aucun doublon. S’il en manque encore, la page de connexion le dit.',
					'La phrase de chiffrement des sauvegardes se garde dans un lieu sûr : sans elle, elles sont illisibles.',
					'« Restaurer » remplace tout le contenu : choisissez le fichier et tapez RESTAURER.'
				],
				link: { href: '/reglages/sauvegardes', label: 'Sauvegardes' }
			},
			{
				title: 'Mettre à jour',
				steps: [
					'Réglages > « Vérifier les mises à jour ».',
					'Téléchargez une sauvegarde.',
					'« Mettre à jour » et saisissez votre mot de passe. Sans ce bouton, suivez les commandes affichées.',
					'La page suit l’installation toute seule et annonce la fin. La version installée est indiquée en bas de l’aide.'
				],
				link: { href: '/reglages', label: 'Réglages' }
			}
		]
	},
	{
		slug: 'problemes',
		title: 'Quelque chose ne va pas',
		about: 'Les blocages les plus courants.',
		sections: [
			{
				title: 'Le solde de la banque ne correspond pas',
				points: [
					'Vérifiez la date du dernier relevé importé.',
					'Vérifiez les soldes d’ouverture.',
					'Cherchez une opération classée alors qu’elle avait sa facture.'
				]
			},
			{
				title: 'Une dépense ou une recette apparaît deux fois',
				text: 'La saisie signale une dépense semblable et les contrôles listent les doublons probables. Sur l’opération de banque, « Défaire le traitement », puis rapprochez-la de la facture.'
			},
			{
				title: 'Impossible d’enregistrer à une date',
				text: 'Le mois est verrouillé, ou l’exercice est clôturé. Un administrateur peut lever un verrou ; une clôture ne se lève pas.'
			},
			{
				title: 'Une page ou un bouton manque',
				text: 'Le module est désactivé, ou votre profil ne l’ouvre pas. Demandez à un administrateur.'
			},
			{
				title: 'Le relevé est refusé',
				text: 'Il contient des opérations nouvelles dans une période verrouillée. Retirez ces dates ou levez le verrou.'
			},
			{
				title: 'Mot de passe oublié',
				text: 'Sur la page de connexion, « Mot de passe oublié ? », puis ouvrez le lien reçu par e-mail dans l’heure.'
			},
			{
				title: 'Trop de tentatives',
				text: 'Cinq mots de passe faux de suite depuis un même appareil bloquent la connexion 15 minutes, pour cet appareil seulement : la personne peut se connecter ailleurs. Attendez, ou choisissez un nouveau mot de passe avec « Mot de passe oublié ? », ce qui lève le blocage.'
			},
			{
				title: 'Un justificatif ne s’ouvre pas (« Vous n’avez pas accès à ce fichier »)',
				text: 'Un justificatif se lit avec l’accès à la partie où il est rangé : Dépenses pour une facture d’achat, Ventes pour une vente, Matériel pour une fiche d’inventaire, etc. Demandez cet accès à un administrateur.'
			}
		]
	},
	{
		slug: 'lexique',
		title: 'Les mots de la comptabilité',
		about: 'Ce que veulent dire les termes affichés.',
		sections: [
			{
				title: 'Les verbes de l’application',
				text: 'Un verbe, un sens, partout.',
				points: [
					'Rapprocher : relier une opération de la banque à ce qu’elle paie (dépense, facture, espèces).',
					'Rattacher : relier une chose à une autre fiche (une dépense à du matériel, une opération à une convention, du matériel à un parc).',
					'Classer : choisir la catégorie d’une opération qui n’a pas de facture.',
					'Découper : scinder un montant en plusieurs catégories.',
					'Retirer, défaire : enlever un paiement ou un traitement. « Annuler » sert seulement à quitter un formulaire ; une facture se corrige par un avoir.'
				]
			},
			{
				title: 'Les comptes',
				points: [
					'Exercice : l’année comptable, souvent l’année civile.',
					'Écriture : la trace d’un mouvement, avec un débit et un crédit de même montant.',
					'Compte : la case du plan comptable où se range un montant.',
					'Catégorie : un nom simple qui désigne un compte.',
					'Justificatif : la pièce qui prouve une écriture (facture, reçu).',
					'FEC : le fichier des écritures, au format demandé par l’administration.'
				]
			},
			{
				title: 'La banque et la clôture',
				points: [
					'Rapprochement : relier une opération de la banque à ce qu’elle paie.',
					'Opération diverse (OD) : écriture saisie à la main, pour ce que ni la facture ni la banque ne produisent.',
					'Extourne : l’écriture inverse, passée le lendemain d’une régularisation.',
					'Report à nouveau : le résultat des années passées, gardé par l’association.',
					'Clôture : la fermeture définitive d’un exercice.'
				]
			},
			{
				title: 'Le budget',
				points: [
					'Charges et produits : ce que l’année coûte et ce qu’elle rapporte, payé ou non.',
					'Résultat : les produits moins les charges.',
					'EBE : ce que l’activité courante dégage, avant l’usure du matériel et les éléments financiers ou exceptionnels.',
					'Amortissement : le coût d’un matériel réparti sur ses années d’usage.',
					'Atterrissage : le montant attendu en fin d’année.',
					'Trésorerie : l’argent réellement disponible.'
				]
			}
		]
	}
];

export const chapterBySlug = (slug: string) => manual.find((chapter) => chapter.slug === slug);

/** The chapters before and after, to read the manual in order */
export function neighbours(slug: string) {
	const index = manual.findIndex((chapter) => chapter.slug === slug);
	return { previous: manual[index - 1], next: index < 0 ? undefined : manual[index + 1] };
}
