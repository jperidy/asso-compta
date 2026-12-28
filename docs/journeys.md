# Parcours

**Verbes de l’interface** (aussi dans le manuel, chapitre « Lexique ») : _Rapprocher_ = lien avec la banque ; _Rattacher_ = lien avec une autre fiche (matériel, convention, parc) ; _Classer_ = choisir la catégorie d’une opération sans facture ; _Découper_ = scinder un montant ; _Retirer_ / _Défaire_ pour agir sur des données ; _Annuler_ seulement pour quitter un formulaire. « Catégorie » est le seul mot pour la liste de choix (« Compte » reste dans les écrans comptables) ; l’« affectation du résultat » est un terme comptable distinct.

> Ce document décrit l’application actuelle. Les parcours repensés (proposition en cours de validation) sont dans [parcours-cibles.md](parcours-cibles.md).

Une page qui affiche une fiche (dépense, devis ou facture, contact, matériel) ne contient aucun champ :
chaque changement a sa page, par un bouton, et l’on revient ensuite sur la fiche. Les listes ouvrent de
même une page pour ajouter ou modifier.

- **Facture à payer** : Dépenses > Ajouter > fichier, informations, « reste à payer ». Elle
  apparaît dans le accueil jusqu’au paiement : la dépense > Enregistrer le paiement.
- **Devis puis facture** : Créer un devis (client et prestation) > « Posons les produits » > « Estimons vos coûts » (administrateurs et profils « Saisie », pas la lecture seule)
  > « Contrôlons le prix » > relire > Valider et numéroter > PDF >
  > Transformer en facture > Valider > Enregistrer le règlement. Chaque étape se passe ou se reprend :
  > Devis > le brouillon > « Modifier les produits et le prix ».
- **Devis d’essai** : tant qu’il est un brouillon (pas encore « Valider et numéroter »), un devis ou une
  facture se supprime : le brouillon > Supprimer. Il n’a ni numéro ni destinataire, la numérotation ne
  change pas. Une fois validé, un devis ne se supprime plus ; une facture s’annule par un avoir.
- **Saisir en série, répéter** : « Enregistrer et en ajouter une autre » (dépense, contact) revient au formulaire vide
  avec la confirmation ; « Dupliquer » sur une dépense ouvre le formulaire pré-rempli (fournisseur, objet, montant,
  catégorie ; ni la date ni le numéro de facture), sur un devis ou une facture crée un brouillon avec les mêmes lignes.
  Un brouillon sans ligne n’offre pas « Valider » : « Ajouter des produits ».
- **Inviter sans serveur d’e-mail** : Réglages > Utilisateurs > Inviter > « Créer le compte et obtenir le lien » : le lien
  (7 jours) s’affiche une fois, à transmettre soi-même.
- **Traiter les tâches l’une après l’autre** : depuis le accueil ou une liste filtrée, ouvrir une
  fiche, faire l’action (payer, valider, ajouter un justificatif…) : on revient à l’endroit de départ,
  avec la confirmation. Le lien « Retour » de la fiche y mène aussi. Technique : l’adresse porte
  `?origine=…` (un chemin de l’application, jamais une adresse extérieure), les formulaires le
  renvoient, `cameFrom` redirige.
- **Produits** : Devis > Produits > Ajouter (nom, unité, prix). Dans l’étape « Posons les produits » :
  « Ajouter un produit du catalogue » (fenêtre) ou « Garder comme produit » sur une ligne libre.
  Le prix est copié dans le devis : le changer dans le catalogue ne touche que les prochains devis.
- **Profil** : menu > Mon profil > nom, adresse e-mail, mot de passe (l’actuel est demandé ; les autres
  connexions sont fermées).
- **Hésitation sur la catégorie** : recherche en mots courants, questions guidées, catégorie
  habituelle du fournisseur, ou « Je ne suis pas sûr·e ».
- **Relevé bancaire** (chaque mois) : Banque > Importer un relevé (OFX) > Opérations à traiter >
  accepter les rapprochements évidents > appliquer les règles > traiter le reste une par une. Les rapprochements « à vérifier » (écart de quelques centimes,
  paiement groupé) s’ouvrent un par un ; un badge « Proposition » les signale dans la liste.
- **Choisir soi-même** : sur une dépense, Rapprocher avec la banque > « Choisir une autre opération » (recherche par libellé ou montant) ; sur
  une opération, « Choisir moi-même une ou plusieurs factures » avec le total en direct.
- **Règles** : à réserver aux flux sans facture (frais bancaires, salaires et charges sociales, échéances de prêt, subventions, virements entre comptes) : les fournisseurs et les clients se règlent par leurs factures, et la catégorie de l’opération vient de la pièce. Banque > Règles > chercher > cliquer une ligne (ou Nouvelle règle) > voir les opérations concernées >
  cocher > enregistrer.
- **Longues listes** : opérations et dépenses par pages de 50 ; les opérations se filtrent aussi par
  année. L’export porte sur tout le résultat filtré, pas sur la seule page.
- **Traitement groupé** : déplier la liste des opérations concernées avant de valider.
- **Export bancaire** : Banque > Opérations > filtrer > Exporter (CSV avec poste et comptes).
- **Postes par catégorie** : Budget > Postes par catégorie > remplir d’après les opérations > relire.
- **Justificatifs non réclamés** : Réglages > Devis et factures > « Les réclamer à partir du ».
- **Justifier un paiement** : Dépenses > la dépense > Rapprocher avec la banque > Rapprocher.
- **Où finira l’année** : Budget (d’après la comptabilité) > atterrissage, « Pour 100 € gagnés »
  (5 dernières années, budget et atterrissage), cascades du résultat et de l’EBE, produits et charges
  par poste : réalisé, reste prévu, atterrissage, écart au budget > Imprimer.
  Un reste prévu faux se corrige en touchant son montant : la page montre le calcul proposé (opérations des
  années passées, budget ou écritures déjà passées), le montant retenu et un motif libre ; Valider ou Annuler
  ramène à la liste, à la même position (ou revient au calcul proposé).
- **Aura-t-on assez d’argent** : Budget > Trésorerie (d’après la banque) > solde estimé au 31/12 >
  courbes par année (cocher les années à comparer, l’année en cours plus épaisse, prévision en
  pointillé), activité, subventions, comptes. « Reste de l’année estimé d’après » : 3 dernières
  années lissées (par défaut) ou l’an passé seul.
- **Regroupements de ventes** : Budget > Regroupements de ventes > Regrouper les comptes (même nom = même ligne) > Saisir le
  budget des ventes.
- **Années passées** : Budget > Années passées > Reprendre une année (FEC, ou tableau
  Compte;Libellé;Montant) ; administrateurs seulement.
- **Financeurs** : Budget > Gérer les financeurs > nom, mots du libellé et, si l'organisme est déjà un contact, ce contact > le graphique et le
  tableau « Qui nous subventionne ? » se mettent à jour.
- **Budget** : Budget > Détail et saisie > saisir les amortissements > comparer
  réalisé, an passé et prévu > pré-remplir l’année suivante >
  ajuster > Enregistrer.
- **Matériel acheté** : Dépenses > la dépense (catégorie d’immobilisation) > Inventaire > Nouvelle fiche
  (plusieurs articles : une fiche chacun ou une seule pour le lot ; la valeur est partagée) ou Rattacher à une fiche existante. Les achats pas encore
  reportés sont listés sur la page Inventaire.
- **Consulter l’inventaire** : la page Inventaire répond à « que faut-il faire, qu’avons-nous, où
  est-il ? » : recherche d’un matériel, opérations à faire dans les 30 jours, valeurs d’achat et
  actuelle, puis le tableau par famille et parc (nombre, valeurs, années d’acquisition, à faire).
  Une ligne ouvre la page de la famille ou du parc (ses matériels en colonnes) ; « Voir tout
  le matériel » donne la liste filtrable.
- **Prévoir un entretien** : « Planifier une maintenance » (Inventaire, parc ou fiche) > quoi, quand,
  sur quels matériels. Elle apparaît 30 jours avant sur la page Inventaire, le accueil, le
  menu et la cloche en haut de l’écran. « Fait » : date, coût, facture ; proposé aussi pour les autres
  matériels prévus le même jour. Le planning montre en retard, 30 jours et plus tard. Pas de répétition
  automatique : on planifie la suivante.
- **Signaler un problème** : le QR code collé sur le matériel (Inventaire > fiche > Étiquette QR, ou
  Étiquettes QR d'une famille ou d'un parc) ouvre `/m/<code>`. L'équipe connectée arrive sur la fiche ;
  toute autre personne voit le nom, le numéro et la famille, et un formulaire de signalement (nom
  facultatif). Les signalements ouverts comptent dans la pastille du menu et s'ouvrent dans
  Inventaire > Signalements : planifier une maintenance (clôt le signalement), « C'est traité » ou
  « Écarter ».
- **Fiche d’un matériel** : Inventaire > la fiche, en lecture : photo, journal, valeurs (coque, voiles,
  moteur), documents. Chaque changement a sa page, par un bouton : Modifier la fiche, Changer la photo,
  Ajouter au journal (réparation, entretien, contrôle, avec sa facture), Ajouter un achat, Gérer les
  documents ; on revient ensuite sur la fiche. L’échéance portée par la
  fiche (péremption) est signalée 30 jours avant, comme une maintenance.
- **Familles et parcs** : Inventaire > Familles et parcs > Nouvelle famille, puis Nouveau parc. Une
  fiche choisit « Famille ou parc ». Le matériel commun d’un parc (voiles de rechange, dérives) est une
  fiche du parc, en quantité. Mêmes mots pour toutes les associations (voile, football, tennis de
  table…) : Établissement, Famille, Parc, Ensemble (un regroupement nommé d’équipements), Équipement.
  Une famille sans parc liste directement les fiches qui y sont rangées.
  Une valeur qui couvre plusieurs fiches se répartit à parts égales, puis se réajuste (« Répartir » sur la fiche ou « Modifier la répartition » sur la valeur, `/inventaire/valeurs/[id]/repartition`) : les montants font toujours le total de la valeur, l’amortissement suit. Un coût de journal noté pour plusieurs fiches est partagé de même (une ligne par fiche, même facture) puis réajusté (`/inventaire/[id]/journal/[ligne]/repartition`) ; une réparation reste une charge, hors de la valeur.
  Une fiche qui compte plusieurs articles se sépare en une fiche par article (« Séparer en N fiches » sur
  la fiche) : la première garde le journal et les documents, la valeur est partagée entre toutes.
- **Graphe de l’inventaire** : Matériel > Graphe (`/inventaire/graphe`) montre l’établissement, ses
  familles, leurs parcs, les ensembles et les équipements en arbre (sur téléphone : un plan indenté). Un
  clic sur un élément donne ses chiffres et mène à sa fiche, à sa modification ou à la création d’un
  équipement. « Seulement ce qui demande une action » ne garde que les branches en retard, à contrôler ou
  hors service. Les familles sont repliées à l’ouverture (boutons « Afficher jusqu’aux… » pour tout
  déplier) ; le fond du graphe se fait glisser à la souris, « Plein écran » l’agrandit, et le matériel sorti
  du parc n’apparaît que si on le demande. Le panneau d’un élément propose d’ajouter une famille, un parc
  ou un équipement (dans un parc, une famille ou un ensemble) : la page d’ajout ramène au graphe tel qu’il
  était (éléments ouverts, choisi, position). « Réorganiser » (bouton de la barre du graphe, accès complet, y compris en plein écran ; « Quitter la réorganisation » en sort, après confirmation s’il reste des déplacements ; la page `/inventaire/graphe/reorganiser` ouvre directement ce mode) : on glisse un parc sur
  une autre famille, un ensemble ou un équipement sur un parc, une famille ou un ensemble, ou on le
  choisit dans « Déplacer vers… » (seule façon sur téléphone). Ce qui bouge est
  jaune, rien n’est écrit avant « Appliquer », qui enregistre tout en une fois ou rien ; quitter la page
  avant demande confirmation. Le contenu d’un ensemble suit son classement ; valeurs, photos et
  étiquettes QR ne changent pas. Un ensemble peut contenir d’autres ensembles, sur trois niveaux au plus.
- **Regrouper en ensemble** : sur la fiche d’un équipement, « Mettre dans un ensemble » > « Créer un nouvel
  ensemble avec ce matériel » (`/inventaire/ensembles/nouveau`), ou « Créer un ensemble » depuis un parc ou
  une famille (page du groupe, graphe). On coche les équipements (les autres restent chacun sur leur fiche) ;
  sans nom, l’ensemble porte celui des équipements accolés, à renommer. La page de l’ensemble
  (`/inventaire/ensembles/[id]`, consultation seule) donne la somme des valeurs et des opérations à faire,
  ses sous-ensembles et ses équipements ; « Modifier » (nom, rangement, observations, « Dégrouper »),
  « Ajouter des équipements existants », « Créer un équipement », « Créer un sous-ensemble » ouvrent chacun
  leur page. « Dégrouper » ne supprime que le regroupement : les équipements restent à leur place.
  Équipements et sous-ensembles suivent la famille et le parc de l’ensemble.
- **Découper une dépense** (`/depenses/[id]/ventilation`) : le justificatif joint (PDF ou image) s'affiche à côté des
  lignes sur grand écran (volet qui reste en vue), repliable sous « Voir la facture » sur téléphone.
- **Créer une valeur depuis une facture découpée** : `/inventaire/nouveau?depense=` et `/inventaire/valeurs/nouvelle?depense=`
  montrent les lignes de la dépense (catégorie, montant) ; le montant proposé est celui des lignes
  d’immobilisation, `?ligne=` reprend celui d’une autre ligne.
- **Rattacher une valeur à plusieurs équipements** : sur le formulaire d'une valeur, une liste avec recherche coche
  d'un coup les équipements d'un parc, d'un ensemble ou d'une famille (JavaScript requis pour ce raccourci ; les
  équipements se cochent aussi un à un sans lui). « Regroupement » est une étiquette libre.
- **Rattacher une dépense à du matériel** : depuis une dépense (carte « Rattachement au matériel » : une ligne par ligne de facture, bouton « Rattacher »,
  cible choisie d’abord parmi l’existant, création possible, enchaînement « passer à la ligne suivante »), ou depuis une fiche, un ensemble, un parc ou une famille (« Rattacher
  une dépense »), vers `/inventaire/affectations/nouvelle` : dépense (ou débit bancaire sans dépense), montant
  (par défaut le reste), cible, répartition égale ou selon la valeur. La page du rattachement
  (`/inventaire/affectations/[id]`, consultation seule) montre la part de chaque fiche ; « Ajuster la
  répartition » et « Modifier » (qui supprime aussi) ont leur page. Une répartition est figée : si la cible change de
  contenu, rien ne bouge, et « Modifier » la répartit de nouveau. Une dépense qui mêle immobilisation et charges se
  ventile en lignes : la part immobilisée suit « Valeurs », la part de charges se rattache ici ; ce que le journal a
  déjà pris est déduit du reste. Liste : `/inventaire/affectations`. Rapport : `/inventaire/couts?annee=` (coût d’achat, valeur nette et frais de
  l’exercice de chaque élément de l’arbre, cumulés vers le haut, et contrôle par compte : dépensé, rattaché, reste).
- **Retrouver une facture ancienne** : sur une valeur ou une ligne du journal, « Enregistrer et chercher
  la facture » > fournisseur, mot ou montant, toutes années confondues > Rattacher. La recherche porte sur
  les dépenses et sur les débits bancaires sans dépense. « Partir d’une facture » (sur la fiche) crée
  une valeur déjà remplie.
- **Inventaire pour le cabinet** (Inventaire > Valeurs et amortissements > « Export pour le cabinet ») : un classeur Excel par exercice, générique : onglet « Inventaire » (chaque valeur avec son mouvement : inchangé, ajouté, sorti avec date et motif, sorti en partie, sorti avant l’exercice, colorées), « Entrées », « Sorties », « À vérifier » et « Légende ». Pour que le cabinet retrouve ses lignes, « Rapprocher avec le cabinet » charge son registre (xlsx ou CSV, colonnes indiquées par leur lettre : référence, compte, libellé, date, valeur) et propose pour chaque ligne la valeur de même date et montant ; on corrige puis on enregistre. L’export reprend alors les références du cabinet et liste de part et d’autre ce qui ne correspond pas.
- **Reprendre un inventaire** : Inventaire > Importer (administrateur) > modèles CSV « matériel » et
  « valeurs » (familles et parcs créés au besoin ; la colonne « Ensemble » regroupe les équipements ;
  « Dépense » rattache une dépense déjà saisie).
- **Amortissements** : Inventaire > Valeurs et amortissements > choisir l’exercice > comparer avec le
  montant saisi au budget > exporter en CSV pour le cabinet.
- **Reprise d’un tableur** : Banque > importer un relevé > Réglages > Reprise des fichiers de l’ancien outil > déposer
  les fichiers CSV.
- **Ventes d’un outil externe** : Factures > Importer des ventes (administrateur) > choisir l’outil (OuiRésa ou format
  standard) > déposer ses fichiers > Analyser > lire les points à vérifier et les totaux > choisir un
  compte de l’application pour chaque code comptable du fichier (retenu pour les imports suivants) >
  Importer. Chaque commande, ses factures et ses avoirs sont repris, non modifiables ici ; reprendre les mêmes fichiers ne
  crée aucun doublon, et un paiement arrivé plus tard complète la commande. Pour un autre outil : mettre
  ses données au format standard (commandes avec lignes, paiements), ou ajouter un connecteur dans
  `src/lib/domain/connectors/`.
  Ces ventes n’ont ni PDF ni règlement à saisir ici. Celles qui ne sont pas soldées forment un groupe à
  part sur le accueil, avec le reste dû ; il se met à jour au prochain import.
- **Chiffre d’affaires par produit** : Ventes > Chiffre d’affaires : répartition par type de produit,
  compte, mois, meilleurs produits et encaissements par mode ; export CSV. Il se lit avant les
  régularisations de clôture.
- **Rapprocher les encaissements** : Banque > Encaissements : les paiements repris d’un outil externe
  et ceux de la vente au comptoir (cartes, chèques vacances, virements ; un ticket compte pour un paiement, négatif dans la liste interne) sont reliés aux crédits du relevé (automatique si une seule solution, sinon à choisir) ; la liste des rapprochements proposés est affichée avant de valider, et l'onglet « À traiter » signale ceux qui attendent ; la même
  page contrôle les écarts mensuels, les paiements absents de la banque et les factures en double.
  La page montre une année à la fois (la courante par défaut, sélecteur « Année affichée ») ; le tableau d’écart compte toutes les remises (ignorées comprises) et tous les paiements (rattachés « par lot », source BATCH, compris) et indique au-dessus le nombre et le montant des remises ignorées et des paiements par lot ; un cumul de l’année par mode (carte, chèque, chèque-vacances, virement, espèces, autre) montre ce qu’aucune opération bancaire n’explique encore. Un paiement se rattache d’abord à la remise du jour ouvré suivant (week-ends et jours fériés exclus), puis à une remise datée de 10 jours avant à 1 jour après sa date (60 jours pour les chèques) ; parmi plusieurs groupes, le plus probable (un seul jour, le plus proche en jours ouvrés, sans vider une autre remise des mêmes jours). Une remise datée jusqu’à 30 jours avant le paiement (saisie tardive ; 15 jours pour un chèque) ou de 60 jours à un an après lui n’est que proposée dans « À choisir », jamais rapprochée seule. Le canal du paiement (« En ligne », « Au comptoir ») est rapproché du contrat commerçant de la remise, appris à partir des rapprochements certains. Deux remises proches (3 jours au plus) sans paiement, dont le total est celui de paiements restés seuls (une vente réglée en deux transactions mais saisie en un paiement), sont proposées dans « À rapprocher ensemble » avec la répartition supposée, seulement si c’est la seule possible ; « Rapprocher ensemble » demande une raison, relie les paiements à la première remise, la seconde pointe vers elle, et le journal d’activité garde qui, quand et pourquoi ; défaire l’une défait le groupe. Une remise sans groupe au centime près, dont un groupe de paiements restés seuls (délai habituel, nombre de transactions annoncé) s’approche à 1 € près (à défaut, des paiements d’un même jour saisis jusqu’à 30 jours après la remise, signalés ; de même pour les grappes), est proposée dans « À un écart près » : « Rapprocher avec l’écart » demande d’où vient l’écart, relie les paiements et comptabilise l’écart en 658 ou 758 (journal BQ) ; défaire le rapprochement le contre-passe. Ces propositions sont lues ensemble : un choix qui laisserait une autre remise sans groupe n’est pas montré, une combinaison unique est signalée, et deux remises qui demandent le même paiement se nomment l’une l’autre ; rapprocher l’une retire la proposition de l’autre. Les paiements de même mode et de même montant ne sont interchangeables qu’à l’intérieur de ces dates (voir [controle-encaissements.md](controle-encaissements.md)). Un virement déjà comptabilisé ou ignoré à partir du relevé et enregistré aussi par l’outil de vente (même montant, nom du client sur la ligne) (recette ou remboursement, ligne comptabilisée ou ignorée) est proposé dans « Virements déjà traités, à rapprocher » : le bouton annule l’écriture du relevé si elle existe (contre-passée) et rapproche. Annuler un lien : détail de l’opération > Annuler le rapprochement. Un virement de l’ANCV (« VIR DRFIP … BDR ») est rapproché des chèques-vacances importés, la commission retenue (2,5 %) étant comptabilisée en 6278.
- **Régularisations de clôture** : Exports > Régularisations de clôture : vérifier les propositions
  (produits constatés d’avance, bons cadeaux), enregistrer ; l’écriture est extournée le lendemain.
- **Modules** : Réglages > Modules : désactiver Banque, Budget, Inventaire, Ventes d’un outil externe ou Régularisations ;
  menus et pages disparaissent, les données restent.
- **Cabinet comptable** : Comptabilité > exercice > Télécharger l’archive complète (écritures, inventaire des immobilisations en Excel, opérations
  bancaires classées et justificatifs).

- **Apprendre à s’en servir** : Aide > le manuel, chapitre par chapitre (précédent, suivant), puis les
  questions fréquentes. Un lien d’un chapitre ouvre la page dont il parle, s’il est permis à la
  personne.
- **Sur téléphone** : navigateur > « Ajouter à l’écran d’accueil » (ou « Installer ») > icône
  « Compta » > se connecter une fois.
- **Infobulles** : sur les graphiques du budget et de la banque, survoler (ou toucher) une barre
  affiche les montants ; Échap les ferme. Les mêmes montants figurent toujours dans un tableau.

## Contrôler les données

Réglages, Cohérence des écritures (administrateurs). Le accueil signale les anomalies. Chaque anomalie est
expliquée avec ses numéros techniques ; le rapport est affiché tel qu'il serait envoyé, puis envoyé au
mainteneur (si `MAINTAINER_EMAIL` et l'e-mail sont configurés) ou téléchargé.

## Classer une opération sans facture : choix habituels

Sur la page d'une opération à traiter, la liste « Catégorie » met en tête (après « Choisir ») la catégorie de la règle qui s'applique, puis les catégories déjà choisies pour des opérations du même compte, de même sens et de libellé semblable (même début de libellé, `suggestPattern`), les plus fréquentes d'abord (4 au plus). Le reste garde l'ordre habituel. Une note sous la liste le dit.

## Comment une opération est rapprochée

Pour chaque opération bancaire non rapprochée, les factures et mouvements déjà saisis sont classés par un score :

- le montant : exact en premier, sinon un écart de quelques centimes (à vérifier) ;
- le numéro de la facture cité dans le libellé de la banque (+ fort) et le fournisseur nommé ;
- les dates : pour une facture déjà payée, l’écart avec la date de l’opération ; pour une facture ouverte, la date de facture
  et l’échéance (avant la facture : peu probable ; près de l’échéance : probable ; très en retard : moins probable) ;
- les lignes déjà rapprochées avec une autre opération bancaire ne sont jamais proposées ;
- une facture ouverte vieille de plus de 360 jours n’est proposée que si le montant ou le numéro la désigne.

Une facture peut être payée en plusieurs fois (espèces puis carte, acompte puis solde) : chaque paiement a sa date, son
moyen et son montant. Le reste à payer reste proposé au rapprochement tant qu’il n’est pas couvert, et une opération plus
petite que la facture se rapproche en « paiement partiel ». Les espèces ne passent pas par la banque.

Quand vous rapprochez à la main une opération dont le libellé ne nomme pas le fournisseur, l’application retient les premiers
mots significatifs de ce libellé comme « alias » du fournisseur ou du client : la fois suivante, ils comptent comme un nom
retrouvé. Dans Banque > Opérations, le traitement groupé accepte par défaut les rapprochements évidents (montant exact et
nom ou numéro retrouvé) ; le menu « Sûreté minimale » permet d’accepter aussi les propositions dont le score atteint un seuil
(montant à quelques centimes près compris), seules celles qui ont un unique meilleur candidat. Depuis une facture de vente,
« Rapprocher avec la banque » propose les crédits du compte de même montant, comme pour une dépense. À la saisie d’une
dépense, un message signale une dépense existante du même fournisseur, même montant et même référence (ou même date), et le
contrôle des données liste les doublons probables.

Chaque proposition affiche ses raisons. Ces limites ne bloquent rien : « Choisir moi-même une ou plusieurs factures » liste
tout, avec les filtres « montant exact » et « cité dans le libellé », et l’écart est affiché avant de valider.

## Caisse

Suivi de l’argent > Caisse : le montant en caisse est calculé à partir des mouvements. « Espèces reçues » (règlement d’une
facture, recette sans facture, ou « à rattacher » si l’on ne sait pas encore) et « Espèces versées » (paiement d’une dépense ou
d’une note de frais, ou « à rattacher » en attendant le justificatif). Les espèces à rattacher se rattachent plus tard depuis la
Caisse ou le accueil. « Versement ou retrait en banque » se rapproche ensuite d’une ligne du relevé : seul à l’import si
le montant est le même à 1 € près (celui du relevé est gardé : la saisie est contre-passée puis repassée à sa date ; si la caisse a été comptée, verrouillée ou clôturée depuis, la saisie reste et l’écart va en 658 ou 758), que la banque l’a compté le jour saisi ou dans les 30 jours suivants et qu’aucun autre ne convient ; sinon il
est proposé sous « Déjà saisis à la main, à rapprocher ». « Valider », « Tout valider » et le classement en caisse ne comptent pas une
seconde fois un tel mouvement, et la saisie à la main prévient quand il est déjà en caisse. Défaire le rapprochement rétablit le montant saisi. Les mouvements saisis que le relevé ne montre pas figurent dans les contrôles de la caisse et dans la liste de clôture. « Compter la
caisse » remet le montant à ce qui est réellement en main : l’écart est enregistré (charge ou produit divers) et reste « à
justifier » jusqu’à ce qu’on l’explique. Un comptage se refait ou s’annule à tout moment.
Les mots qui font reconnaître un dépôt ou un retrait d’espèces dans un libellé de banque (VERST, DEPOT, RETRAIT, AUTOMATE…) se règlent dans Réglages > Caisse ; la liste d’origine peut être rétablie. Une opération proposée à tort se refuse avec « Pas des espèces ».
La page « Mouvement entre la caisse et la banque » liste les opérations du relevé qui ressemblent à des espèces
(versement, dépôt, retrait, automate…) avec « Valider » pour chacune ou « Tout valider » pour tout le relevé : un crédit
devient un dépôt de la caisse vers la banque, un débit un retrait. Elle liste aussi les mouvements déjà enregistrés. Les
lignes d’historique repris à l’import sont proposées aussi, mais « Valider » ne fait que les identifier comme mouvements de caisse (aucune écriture, pas d’effet sur le solde de la caisse) ; elles se listent sous « Historique identifié » et l’identification peut être retirée. Celles qui tombent dans un exercice ouvert peuvent ensuite être comptabilisées en caisse (« Comptabiliser en caisse ») : l’écriture est un virement entre la caisse et le compte bancaire de la ligne, pour que la caisse et la banque tiennent compte des dépôts de l’exercice.

## Conventions

Module « Conventions » (désactivable dans Réglages > Modules), dans le menu Association. Une convention est une fiche :
titre, type (subvention, partenariat, mise à disposition de locaux ou de matériel, prestation, mécénat, autre), organisme
(un contact), sens de l’argent (reçu ou versé), montant prévu, dates de signature, de début et de fin, date du compte rendu à
remettre, notes. Les documents (convention signée, avenants, courriers) se déposent depuis « Gérer les documents ». Un
échéancier liste les versements prévus. « Rattacher une opération » (ou, depuis une opération bancaire, « Rattacher à une
convention ») dit quelle convention explique une ligne du relevé : le total reçu ou versé se compare au montant prévu. Le
rattachement ne comptabilise rien : l’opération garde son traitement. Le accueil signale la fin d’une convention, un
compte rendu à remettre et un versement attendu qui n’est pas arrivé. Une convention sans document ni opération se supprime ;
sinon elle se résilie et reste consultable. Une convention peut désigner un financeur du budget : « Rattacher les opérations
du financeur » rattache en une fois les opérations libres du bon sens dont le libellé reconnaît ce financeur, entre 30 jours
avant le début et 60 jours après la fin de la convention.

## Traiter à la suite, verrouiller, archiver, répartir

- **Traiter à la suite** : le menu affiche, pour Dépenses, Ventes, Caisse, Banque et Inventaire, le nombre d’éléments à traiter. Les boutons « Tout traiter à la suite » du accueil ouvrent le premier dossier d’une file (`/traiter/<file>`) ; un bandeau permet de passer à un autre dossier ou d’arrêter ; arrêter comme finir la file ramène à l’accueil, d’où elle est partie (cas 2 de l’audit U-30, rejoué en e2e).
- **Verrouillage** (Réglages > Verrouillage) : jusqu’à la fin d’un mois contrôlé, plus aucune écriture ne se crée, ne se contre-passe ni ne se rapproche. Retirer ou reculer le verrou demande un motif, conservé dans le journal d’activité.
- **Archives** (Réglages > Archives) : copie en lecture seule des opérations d’avant une date (banque, dépenses, ventes, règlements, caisse), consultable et exportable depuis le menu Archives.
- **Découper une dépense** : une facture peut porter plusieurs lignes (catégorie, axe, période concernée). La somme des lignes doit égaler le total ; les écritures sont recomptabilisées. L’**axe d’analyse** (Réglages > Axe d’analyse) est un second regard facultatif (activité, projet, site) choisi par ligne.

- **Contrôles de la caisse** (Caisse > Contrôles) : entrées et sorties sans explication, versements ou retraits à retrouver en banque, écarts de comptage non expliqués. Au-delà du délai réglé dans Réglages > Caisse (10 jours par défaut), un mouvement est « en retard » et le accueil le signale.

- **Clôture de l’exercice** (Comptabilité > Préparer la clôture, administrateur) : liste d'étapes dans l'ordre de la clôture (brouillons, banque, caisse, régularisations*, amortissements, intérêts courus, subventions*, écritures diverses (rappel), validation du cabinet, verrouillage ; * = « à vérifier », ne bloque pas) avec une « Prochaine étape » en tête, puis confirmation en tapant l’exercice. La clôture est définitive ; le report à nouveau est passé au premier jour de l’exercice suivant (résultat en 120 ou 129). Une erreur découverte plus tard se corrige par une écriture à cette date, avec la mention de la date d’origine.

- **Solder une convention** (fiche de la convention > Solder) : date de solde et date du compte rendu remis ; les rappels s’arrêtent, la convention peut être rouverte. La valeur des contributions en nature (locaux, matériel) s’indique à titre d’estimation dans la fiche.

- **Abandon de frais** (note de frais non réglée > Abandonner le remboursement) : la personne renonce au remboursement ; la dette (467) est soldée contre un don (75412). L’application ne produit pas le reçu fiscal.

- **Import bancaire et verrou** : un relevé dont des opérations nouvelles tombent dans une période verrouillée est refusé en entier, avec le motif ; déverrouillez ou retirez ces lignes.

- **Soldes d’ouverture** (Réglages > Soldes d’ouverture) : au démarrage, banque, caisse, créances, dettes, emprunts et autres comptes d’après le dernier bilan, en une écriture d’ouverture ; l’écart est porté au report à nouveau (110 ou 119).
- **Opérations diverses** (Comptabilité > Voir les écritures diverses, saisie réservée à
  l’administrateur) : écriture à plusieurs lignes, équilibrée, à partir d’un cas courant (charge
  payée d’avance, facture pas encore reçue, recette d’avance, vente à facturer, affectation de
  l’excédent) ou libre, avec extourne et justificatif facultatifs. La caisse et la banque ne s’y
  saisissent pas. Une écriture validée ne se modifie pas : elle s’annule par une écriture inverse.
- **Dotations aux amortissements** (Comptabilité > Préparer les dotations) : l’usure des valeurs de l’inventaire est passée en une écriture en fin d’exercice (6811 / 28…), et la clôture la réclame.

- **Résultat par axe** (Comptabilité > Voir le résultat par axe) : recettes, dépenses et résultat de l’exercice par valeur de l’axe d’analyse ; les lignes sans valeur sont regroupées à part. L’axe se choisit sur chaque ligne d’une dépense répartie, et pour toute la facture sur le formulaire de vente.

- **Hypothèses et versions du budget** (Budget > Hypothèses, Versions validées) : des variables nommées (effectifs, tarifs, hausses) avec leur explication, et la validation du budget sous un nom, avec la date et l’instance (texte libre). La version fige les montants prévus et les hypothèses ; sa page montre ce qui a changé depuis. Les hypothèses sont propres à une année : on choisit l’année, et « Reprendre les hypothèses de l’année précédente » prépare le budget suivant (variables et postes calculés) sans modifier l’ancien ; l’historique d’une année reste lisible, et les versions validées en gardent une copie.

- **Emprunts** (menu Emprunts, module facultatif) : prêteur choisi parmi les contacts (ou ajouté sur place ; un emprunt ancien garde son texte jusqu'à ce qu'on choisisse le contact), montant, taux, durée et première échéance du contrat ; les « Déblocages » quand le prêt est versé en plusieurs fois. Les échéances se calculent, ou se saisissent d’après le tableau du prêteur, qui fait foi. La page donne le capital restant dû, les échéances des cinq prochaines années et leur poids sur 100 € gagnés ; le budget de l’année en cours reprend ces repères. En fin d’exercice, Comptabilité > Préparer les intérêts courus passe la charge (6611 / 1688) avec son extourne le lendemain ; la clôture le réclame.

- **Acompte sur un devis** (devis émis > Acomptes) : l’argent reçu avant la facture est gardé en avance client (4191). Quand le devis devient facture, l’acompte est imputé sur la facture (OD : 4191 / 411) et devient l’un de ses règlements ; le reste à payer se règle ensuite normalement. Le rapprochement bancaire d’un acompte n’est pas encore proposé.

## Démarrer ou reprendre l'existant

Réglages > Démarrer ou reprendre l'existant (`/reglages/demarrer`) : les imports qu'on fait une fois, dans l'ordre (soldes d'ouverture, reprise des fichiers de l'ancien outil, années passées du budget, import du matériel, valeurs rapprochées du cabinet), chacun avec son état quand l'application peut le savoir (`domain/start.ts`). Dessous, les imports réguliers (relevé bancaire avec la date de la dernière opération connue, ventes d'un outil externe) restent dans leur flux et ne sont que rappelés.

## Un contact, plusieurs rôles

Une organisation n'existe qu'une fois dans « Contacts ». Sa fiche indique ses rôles, calculés d'après ce qui est enregistré (`domain/contact-roles.ts`) : fournisseur (type ou dépenses), client (type ou ventes), adhérent (cotisations), financeur (convention où l'argent arrive, ou financeur du budget relié), prêteur (emprunt relié). Un financeur du budget et un emprunt peuvent désigner un contact (`Funder.contactId`, `Loan.contactId`) : le nom du contact remplace alors le texte saisi. À la création d'un contact, un message prévient si un autre porte le même nom écrit autrement ou le même SIRET (chiffres seuls, `sameSiret`) : un avertissement, jamais un blocage. Le choix de l'« Organisme » d'une convention propose d'abord les contacts déjà financeurs (financeur du budget relié, convention où l'argent arrive, emprunt relié), suffixés « · financeur » (`listAgreementContacts`).

## Retrouver sa place dans une longue liste

Les listes des dépenses et des ventes donnent à chaque fiche leur adresse en `origine`, terminée par `#depense-N` ou `#vente-N` : après un enregistrement, la liste s'ouvre sur la ligne de la fiche modifiée, même sans JavaScript. « Annuler » et le lien de retour reviennent dans l'historique et le navigateur restaure le défilement.

## Confirmer une action destructive

Une règle, pour savoir où l'on confirme :

- **Irréversible** (rien ne la défait, ou elle émet un document numéroté) : une page à part, qui dit ce qui change et ce qui ne change pas (`components/ConfirmPage.svelte`). C'est le cas de « Supprimer ce devis / ce brouillon » (`/ventes/[id]/supprimer`), « Annuler la facture par un avoir » (`/ventes/[id]/avoir`), « Annuler la dépense » (`/depenses/[id]/annuler`), « Supprimer l'emprunt » (`/emprunts/[id]/supprimer`), « Abandonner le remboursement » et « Refuser un brouillon ».
- **Réversible** (on peut le refaire : retirer un paiement, défaire un rapprochement ou un traitement, retirer une ligne, une photo, une règle, supprimer une fiche qui n'a ni journal ni document) : une confirmation sur la page même (`ui/Confirm.svelte`, bouton « Confirmer : … »).

## Saisie non enregistrée

Tout formulaire du composant `Form` compare son contenu à celui de l'ouverture (`components/unsaved.ts`). Si la personne a saisi quelque chose et le quitte sans enregistrer, une boîte de dialogue demande « Rester sur la page » ou « Quitter sans enregistrer » (lien interne, retour arrière), et le navigateur pose sa propre question en cas de rechargement, de fermeture de l'onglet ou de changement de site. Retaper l'ancienne valeur annule l'alerte ; un refus du serveur garde la saisie, donc l'alerte. Un champ rempli par le code sans projet de saisie (ligne ajoutée par un bouton) ne déclenche l'alerte qu'à la saisie suivante. Les formulaires de recherche et de filtre (GET) n'ont rien à perdre et ne la déclenchent pas.

## Valeurs proposées à la saisie

- Dépense : « Est-elle déjà payée ? » est présélectionné « Oui » pour une note de frais (la personne a avancé l'argent), et selon la majorité des 20 dernières dépenses (au moins 5, pas d'égalité). Un choix explicite de la personne n'est jamais écrasé.
- Devis et facture : « Type de recette » ne propose que les ventes (comptes 70x : prestations, marchandises, produits annexes) ; un document existant garde sa catégorie. « Valable jusqu'au » / « À régler avant le » indique la date qui sera retenue si le champ reste vide.

## Brouillons de dépenses

Une pièce reçue sans toutes les informations se garde de côté : sur « Nouvelle dépense », le bouton « Garder en brouillon » enregistre l'objet, le fournisseur saisi, le montant et les fichiers, sans rien comptabiliser. La liste « Dépenses à compléter » (bouton « À compléter » sur les dépenses) propose « Compléter », qui rouvre le formulaire prérempli ; à l'enregistrement, les fichiers suivent la dépense et le brouillon disparaît. Un brouillon se supprime depuis le formulaire repris.

Le même circuit sert d'approbation pour une note de frais : le brouillon est « Soumis », puis « Approuvé » (il devient la dépense, et la dette envers la personne) ou « Refusé » avec un motif, que la personne corrige avant de soumettre de nouveau. Rien n'est comptabilisé avant l'approbation.

## Axe d'analyse sur chaque ligne de vente

Quand un axe d'analyse est défini, chaque ligne d'une facture ou d'un devis a son propre choix d'axe (« Aucune » par défaut), de sorte qu'une facture mêlant plusieurs activités se répartit dans l'analyse. Le devis transmet l'axe de ses lignes à la facture.

## Reclasser une vente reprise

Sur une facture reprise d'un outil, « Reclasser les lignes » permet de corriger le compte de produits et l'axe d'analyse de chaque ligne. Si le compte change, l'écriture est annulée puis comptabilisée de nouveau (jamais modifiée). La ligne porte la mention « Modifié ici » et une reprise ultérieure des mêmes fichiers ne la change pas.

## Virements entre comptes

« Virements entre comptes » (page Banque) rapproche un débit d'un compte et un crédit du même montant sur un autre compte, à deux jours près. Les paires sont cochées d'avance ; valider classe chaque ligne sur le compte 58, qui se solde à zéro, et chaque ligne reste annulable séparément.

## Validation par le cabinet

Avant la clôture, l'administrateur enregistre la validation des comptes par le cabinet (date, nom, remarque). La liste de contrôle de la clôture compte ce point : sans validation, l'exercice ne se clôture pas. Le cabinet lui-même consulte l'application avec un profil « Lecture », réglable par partie du menu.

## Postes de budget calculés

Depuis les hypothèses, « Postes calculés » permet de définir un poste du budget comme une quantité multipliée par un prix, tous deux pris dans les hypothèses (stages vendus × tarif). Modifier une hypothèse met le montant du poste à jour. Saisir un autre montant à la main dans le budget met fin au calcul ; « Retirer le calcul » garde le montant tel quel.

## Acomptes et banque

Un acompte reçu sur un devis se propose à une ligne de banque comme une facture déjà réglée : le rapprochement ne passe aucune écriture de plus. Quand le devis devient facture, le rapprochement suit l'acompte sur la facture.

## Chèques en main

Un chèque encaissé sur une facture ou un acompte reste « en main » (compte 5112) : Caisse > Chèques en main liste ceux qui n'ont pas encore été déposés. On coche ceux d'un même dépôt et on enregistre la remise : une écriture de banque les fait passer du 5112 au 512, et la ligne du relevé s'y rapproche comme un versement. Annuler la remise remet les chèques en main ; un chèque remis ne s'annule pas avant sa remise. Les règlements rapprochés directement d'une ligne de banque ne passent pas par le 5112. Les chèques repris d'un outil externe suivent le même chemin : ils restent au 5112, et le rapprochement avec la ligne de banque de la remise les fait passer au 512 (annuler le rapprochement les remet en main). Les chèques-vacances de l'outil externe et du comptoir attendent de même au 5118 « Chèques-vacances à encaisser » : le rapprochement du virement de l'ANCV les fait passer au 512, commission à part. Un chèque-vacances reçu sur une facture ordinaire ou en acompte reste compté en banque, comme avant. Les chèques-vacances importés comptés au 512 avant cette règle et non rapprochés sont listés dans Banque > Encaissements, « Chèques-vacances encore comptés en banque » : on coche ceux que l'ANCV n'a pas encore remboursés, et le bouton les passe au 5118 à la date de chaque paiement.

## Ce qui a changé depuis le dernier export

La page Comptabilité rappelle la date du dernier export de l'exercice (archive, FEC ou CSV) et le nombre d'écritures saisies depuis, pour savoir s'il faut renvoyer les fichiers au cabinet.

## Profil Cabinet

Un utilisateur peut recevoir le profil « Cabinet comptable » : il consulte pièces, écritures, journal, grand livre, balance et exports, télécharge les fichiers, et ne peut rien créer ni modifier. Comme pour « Lecture », l'accès se restreint encore par partie du menu.

## Dons et reçus fiscaux

Autres recettes > Dons et reçus liste les dons et le mécénat enregistrés comme recettes (comptes 7541 et 7542), avec la mention « Sans reçu » tant qu'aucun reçu n'est noté. Le reçu est établi au modèle officiel hors de l'application ; on y enregistre son numéro (unique), sa date et son fichier. L'application ne produit pas encore le reçu : le modèle officiel et les conditions restent à vérifier à la source.

## Comparer les deux estimations

Pour l'année en cours, le détail du budget montre la trésorerie estimée au 31/12 avec la méthode choisie et, juste dessous, avec l'autre méthode (les trois dernières années lissées, ou l'an passé seul), pour juger de l'écart.

## Cotisations des adhérents

Autres recettes > Cotisations enregistre chaque cotisation : l'adhérent (un contact, éventuellement créé sur place), la période couverte, le montant et le moyen de paiement. La recette est passée sur le compte 756 et la liste montre, pour l'année choisie, qui a payé, ainsi que les adhérents à jour aujourd'hui.

La liste montre aussi, avec leur origine, les cotisations du registre (importées d'OuiRésa ou ajoutées sur une fiche). Elles sont seulement affichées : aucune écriture n'en naît, l'import des ventes s'en charge.

« Enregistrer et en ajouter une autre » (cotisations et recettes sans facture) rouvre le formulaire avec la date et le moyen de paiement de la saisie précédente (`?date=&moyen=&suite=1`) ; montant, personne et libellé sont vidés.

## Reçus fiscaux générés

Autres recettes > Dons et reçus fiscaux : pour un don de particulier (compte 7541), « Générer le reçu » demande le donateur (nom, adresse), la nature du don et le mode de versement, puis numérote le reçu (RF-année-0001) et produit un PDF qui reprend les rubriques du Cerfa 11580*05. Il faut avoir renseigné dans Réglages > Association l'adresse, le SIRET (ou le numéro RNA) et l'objet. Le mécénat d'entreprise (7542) n'est pas concerné : il a son propre modèle. On peut toujours enregistrer à la place le numéro et le fichier d'un reçu établi ailleurs.

## Import de relevé CSV

Banque > Importer un relevé accepte aussi un fichier CSV (colonnes Date, Libellé, Montant ou Débit et Crédit, Référence facultative). Comme un CSV ne dit pas de quel compte il vient, on choisit le compte ; le solde final est facultatif (sans lui, le solde connu est conservé). Les lignes déjà importées sont reconnues et ignorées.

## Subventions d'investissement

Comptabilité > Subventions (administrateurs) : une fiche par aide reçue pour du matériel. La fiche ne passe aucune écriture ; l'aide s'enregistre au compte 131 quand elle est reçue (catégorie « Subvention d'investissement reçue »).

- **Créer la fiche** : depuis l'opération bancaire classée au 131 (« Rattacher à une subvention » > « Créer la fiche »), ou depuis la liste. Montant accordé, convention ou décision, et rien d'autre si le matériel est à l'inventaire.
- **Versements reçus** : les écritures du 131, opérations bancaires ou écritures diverses ; plusieurs par fiche (acompte, solde). Si le traitement d'une opération est défait, son rattachement tombe.
- **Matériel financé** : biens de l'inventaire et montant payé sur chacun (réparti selon les valeurs s'il est laissé vide), sans dépasser la valeur du bien toutes aides confondues. La reprise suit l'amortissement de chaque bien. Sans bien, on saisit la date de mise en service et la durée ; sans rien, l'aide attend et n'est pas reprise. Un bien financé ne se supprime pas de l'inventaire.
- **Aide plus ancienne que le logiciel** : « Déjà repris » et « Fin du dernier exercice repris », d'après le tableau du cabinet.
- **Reprise de l'exercice** : une écriture de fin d'exercice (débit 139, crédit 747), dont la part de chaque subvention est gardée. La liste signale l'écart entre le compte 131 ou 139 et les fiches. Pour changer un chiffre déjà compté dans un exercice ouvert, annuler la reprise puis la refaire ; après clôture, l'écart est repris sur l'exercice ouvert.
- **Sortie d'un bien avant terme** : la fiche le signale ; l'écriture du reste à reprendre se passe à la main avec le cabinet.

## Soldes d'ouverture depuis la balance du cabinet

Réglages > Soldes d'ouverture propose, en plus de la saisie manuelle, d'importer un fichier CSV (Compte, Libellé, Débit, Crédit), une ligne par compte, par exemple tiré du bilan détaillé du cabinet. Les comptes que le plan de l'application ne connaît pas sont créés avec leur libellé ; un écart d'arrondi se porte au compte 110 ou 119. L'écriture d'ouverture reste annulable.

## Caisse enregistreuse

Module facultatif de l’application **Ventes**, désactivé par défaut : Réglages > Modules > Caisse enregistreuse. « Ouvrir la caisse », en haut de chaque page de Ventes, montre la caisse sans la barre du haut ; « Plein écran » cache aussi le navigateur, « Quitter la caisse » ramène à « Caisse du jour ». Les produits se gèrent dans Ventes > Produits et tarifs, un seul catalogue pour les devis et la caisse ( nom, prix, unité, image choisie ou photographiée au téléphone, « En vente à la caisse », « Proposé aussi dans les devis »). L'écran de vente les montre en tuiles avec leur image ; un appui ajoute un article, « − » le retire (le champ numérique fonctionne aussi sans JavaScript). Puis le moyen de paiement (espèces, carte, chèque, chèque vacances, virement, autre), la date (modifiable pour rattraper une vente) et un client facultatif (« Client de passage » par défaut). « Encaisser » crée un ticket numéroté dans la série T (distincte de la série F), déjà réglé, et l’on reste sur la caisse pour la vente suivante (« Voir le ticket » pour qui a accès aux ventes) : les espèces vont en caisse (53), les cartes, virements et « autre » sont comptés en banque dès la vente et attendent le relevé, les chèques vacances attendent le virement de l'ANCV au 5118 : « Banque › Encaissements » les rapproche des remises (une remise de carte couvre plusieurs tickets, comme pour un outil de vente externe) et les compte dans l'écart mensuel avec la banque ; les chèques restent en 5112 jusqu'à la remise. « Clôturer la journée » affiche les totaux du jour par moyen de paiement, les espèces attendues et un lien vers le comptage de caisse.

## Chercher dans les listes

Dépenses, devis et factures, contacts, produits, recettes, catégories et achats prévus ont un champ
« Rechercher » (tous les mots saisis doivent apparaître, sans tenir compte des accents ni des majuscules)
avec un exemple en grisé. Dépenses : catégorie ; devis et factures : statut ; contacts : client ou
fournisseur ; produits : proposés ou masqués ; catégories : dépense ou recette. Les filtres passent par
l'adresse de la page, ils marchent sans JavaScript.

## Menu

Groupé par ce que l’on fait : **Dépenses** (factures et frais), **Recettes** (devis, factures clients,
autres recettes et caisse), **Suivi de l’argent** (banque, budget, comptabilité), **Association**
(contacts, inventaire), puis Réglages et Aide. Les modules désactivés disparaissent, et un titre sans
entrée aussi. Les nombres à côté des entrées suivent les actions de chacun : ceux des autres
personnes connectées apparaissent en moins d’une minute.

## Droits des utilisateurs

Réglages > Utilisateurs > choisir la personne : un tableau donne un niveau par application (Dépenses, Ventes,
Ventes : caisse, Contacts : personnes et adhésions, Contacts : fournisseurs et partenaires, Trésorerie, Budget, Comptabilité, Matériel, Équipe : temps de travail, Équipe : actions et projets, Administration) : « Complet »,
« Saisie limitée », « Lecture seule » ou « Aucun ». Des modèles (Accueil, Direction, Salarié, Cabinet comptable…)
préremplissent le tableau et se combinent. Saisie limitée : l'accueil encaisse en caisse, propose des dépenses et des
adhésions ; un salarié saisit ses heures et complète les fiches d'inventaire. Une application sans accès disparaît de
l'accueil et de la barre du haut, et ses pages sont refusées ; en lecture seule, les actions sont refusées. L'accueil,
l'aide et le profil restent ouverts à tous. Le prévisionnel (Budget > Reste prévu) se corrige poste par poste, par le niveau
Complet. La recherche (loupe en haut) ne cherche que dans les applications ouvertes.

## Réglages et sauvegardes

- Réglages : vue d’ensemble (e-mail, sauvegardes, nouvelle version), puis menu latéral.
- « Vérifier les mises à jour », en bas de la vue d’ensemble, interroge le projet sans attendre le
  délai d’un jour.
- Mettre à jour : Réglages > « Mettre à jour » > mot de passe. La page « Mise à jour » indique que
  l’installation est en cours, puis son résultat, avec le journal en cas d’échec.
- Restaurer : Réglages > Sauvegardes > choisir le fichier > garder ou non les comptes actuels >
  saisir RESTAURER.

## Temps de travail

Module facultatif, désactivé par défaut. L’onglet **Personnes** (direction seule) réunit salariés et bénévoles : contrats, compte, congés restants, actions en cours. La direction y ajoute une personne (contrat, convention,
heures par semaine et par an, jours travaillés par semaine : 5 ou 6, qui proposent 25 ou 30 jours de congés,
modifiables), puis « Planifie » une semaine type sur une période. Un contrat se modifie sur sa propre page
(Personnes > la personne > Modifier) ; un renouvellement est un nouveau contrat, l'ancien recevant sa date de fin.

**Fiche navette de paie** : Équipe > Paie > la personne > compléter (primes, acompte, frais, observations) > « Valider la fiche » (elle est figée) >
PDF > transmettre soi-même. Un changement ultérieur du calendrier apparaît « À régulariser » sur celle du mois suivant.

**Solde de congés repris** : Personnes > la personne > « Modifier la fiche » > solde du bulletin et sa date. Il remplace le calcul pour la période
où il tombe ; au dernier jour d'une période, il s'ajoute aux jours de la suivante. Vide : calcul depuis le contrat.

La fiche d’une personne est un calendrier : année (par défaut), mois ou semaine. On saisit
directement dans les cases (heures, ou C, M, F, A pour une absence) puis « Enregistrer » ; il n’y a
ni modale ni page de saisie, exception voulue à la règle « une page affiche ou modifie ». Une
journée passée non saisie reste vide : le prévu n’est ni montré ni recopié. Les journées à venir
portent le prévu, que seule la direction change. L’atterrissage au 31 décembre (heures en trop ou
manquantes) suit la saisie avant même l’enregistrement. Chaque saisie garde son auteur et sa date.
Sous la semaine, le reste de l’équipe : la direction y saisit, le bureau consulte.

Si le fait et le prévu dépassent le forfait, « Ajuster le reste » réduit les journées à venir après
avoir montré l’effet mois par mois. La direction et le bureau déclarent les heures supplémentaires.

## Actions de l’équipe et projets

Module facultatif (`actions`), dans l’application **Équipe**, avec un droit distinct de celui des heures. Il arrive désactivé.

- **Confier** : Équipe > « Nouvelle action » (intitulé et durée, puis si possible échéance et responsable). Seule la direction confie à quelqu’un d’autre ; un salarié prend une action libre par « Je la prends ». Pilotage > cocher plusieurs actions > « Confier ».
- **Faire avancer** : la fiche > « C’est fait », « Mettre en attente » (quoi, et quand relancer), « Annuler l’action » (motif). Le retard et le risque de retard se calculent, avec leur raison.
- **Répéter** : dans le formulaire, « Répétition » (jour, semaine, mois, 3 mois, 6 mois, an, autre rythme), puis les jours de la semaine (mardi et jeudi) ou le rang dans le mois (dernier mardi), et une fin facultative ; les prochaines dates s’affichent. La suivante naît quand celle-ci est faite ou sautée ; quotidienne ou hebdomadaire, elle reprend sa place dans l’agenda.
- **Enchaîner** : dans le formulaire, « Matériel, dépendances » > « Attend la fin de » > chercher et ajouter une ou plusieurs actions à faire.
- **Filtrer l’agenda** : « Montrer » > une nature, ou « Tout ». Les mêmes pastilles servent de légende.
- **Reporter** : la fiche > « Reporter l’échéance », ou « Déplacer » le travail d’un jour, ou glisser un travail vers un autre jour. Si l’action a pu commencer : « déjà commencée ? » et le temps restant. Commencée, elle reste en retard.
- **Placer** : « Agenda et temps » > glisser une action sur une journée, ou « Placer » puis « Placer ici ». Déposer donne le responsable et l’échéance à qui n’en a pas. Le temps libre vient des heures prévues au planning. « Réserver du temps » retire des heures à placer (cours, encadrement).
- **Projet** : Projets > « Nouveau projet » (modèle ou édition précédente) > confier les actions > suivre l’état > « Clore le projet ». Reporter propose de décaler les échéances.
- **Maintenance** : Matériel > la maintenance > la confier ; ou « Nouvelle action », nature « Maintenance », puis cocher un matériel, un parc, un ensemble ou une famille (raccourci avec JavaScript, comme dans « Planifier une maintenance »). Un groupe coché en entier est suivi : l’action suivante d’une répétition prend le matériel ajouté depuis. Fait en plusieurs fois : noter chaque matériel dans Maintenances. L’action et la maintenance partagent l’échéance et le « fait ».
- **Partir d’un document** : la fiche > « Documents de départ » > télécharger la trame, ou « Ajouter un document ». La fiche montre aussi ceux des actions attendues et de l’action principale ; répétitions et prochaine édition les reprennent.
- **Personne sans compte** : Personnes > « Ajouter un bénévole » (sans le temps de travail : Pilotage > « Personnes »). Son relais (responsable du projet, sinon la direction) note l’avancement : Pilotage > « Personnes sans compte ». Rien de cela dans « Mon agenda », qui ne montre que ses propres actions et celles que l’on suit.
- **Résumé** : le lundi par e-mail ; Mon agenda > « Résumé de la semaine » le montre et le coupe.

« Agenda et temps » est, avec le calendrier du temps de travail et le graphe de l’inventaire, une exception à la règle « une page affiche ou modifie ».

## Contacts

L’application **Contacts** (`/repertoire`) réunit adhérents, clients, fournisseurs, partenaires et donateurs, une ligne chacun.

- **Trouver** : boutons du haut (Adhérents à jour, Anciens adhérents, Clients, Fournisseurs…), recherche, puis critères fins (cotisation, licence, achat, liste, compte).
- **Proposer dans les dépenses ou les factures** : à la création, ou sur la fiche > « Modifier la fiche » > cocher Fournisseur ou Client.
- **Réunir les fiches en double** : bandeau de la liste > « Réunir les fiches » > les paires de même nom et même adresse d’un coup, les autres une par une. « Ce n’est pas la même personne ? » (cadre Facturation de la fiche) défait.

## Adhérents

Registre par année : une personne a des titres (cotisation, licence) qui donnent un état à une date (à jour, à venir, expiré, aucun) selon les règles de validité de l’association. Aucune catégorie n’est prédéfinie : la liste se filtre avec les mêmes critères que les audiences (« Ajouter un critère »), gardés dans l’adresse de la page et jugés au jour choisi (« Situation au ») ; les encadrés de compteurs sont des filtres rapides qui s’y ajoutent. Importer depuis OuiRésa se fait en deux temps (analyse puis import) et ne crée aucun doublon au réimport. Une fiche affiche, ses modifications ont leur page : « Modifier », « Ajouter un titre », « Regrouper en foyer ».

## Listes de diffusion

Communication > Listes > « Nouvelle liste » : un nom, des contacts cherchés et ajoutés un à un, ou des adresses écrites une par ligne (elles n’ont pas besoin d’être dans les contacts). La liste > « Écrire à cette liste » ouvre un message dont le public est choisi. « Ajouter des membres », « Retirer », « Renommer ou supprimer ». La liste garde la personne : si son adresse change, la liste suit.

## Envoyer un courriel à plusieurs personnes

Réglages (une fois) : adresses d’expédition (pour chacune, le mot de passe de sa boîte et les personnes qui peuvent l’utiliser), puis « Contrôler le domaine d’envoi » (SPF, DKIM, DMARC) pour savoir quoi corriger chez l’hébergeur. Puis : public (listes de diffusion et audiences) → vérification des adresses (retirer, ajouter, mettre de côté) → message (expéditeur parmi les adresses permises, éditeur visuel ou Markdown, aperçu en direct) → test à une adresse de son choix → envoi par paquets, avec suivi, pause, reprise et annulation. Chaque message porte un lien de désinscription qui vaut pour l’adresse. Rien n’est modifié dans l’audience par les retraits et ajouts d’un message.
