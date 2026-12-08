# Parcours

Une page qui affiche une fiche (dépense, devis ou facture, contact, matériel) ne contient aucun champ :
chaque changement a sa page, par un bouton, et l’on revient ensuite sur la fiche. Les listes ouvrent de
même une page pour ajouter ou modifier.

- **Facture à payer** : Dépenses > Ajouter > fichier, informations, « reste à payer ». Elle
  apparaît dans le tableau de bord jusqu’au paiement : la dépense > Enregistrer le paiement.
- **Devis puis facture** : Créer un devis (client et prestation) > « Estimons vos coûts » (administrateurs et profils « Saisie », pas la lecture seule)
  > « Posons les produits » > « Contrôlons le prix » > relire > Valider et numéroter > PDF >
  > Transformer en facture > Valider > Enregistrer le règlement. Chaque étape se passe ou se reprend :
  > Devis > le brouillon > « Modifier les produits et le prix ».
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
- **Choisir soi-même** : sur une dépense, Associer une opération > « Choisir une autre opération » (recherche par libellé ou montant) ; sur
  une opération, « Choisir moi-même une ou plusieurs factures » avec le total en direct.
- **Règles** : Banque > Règles > chercher > cliquer une ligne (ou Nouvelle règle) > voir les opérations concernées >
  cocher > enregistrer.
- **Longues listes** : opérations et dépenses par pages de 50 ; les opérations se filtrent aussi par
  année. L’export porte sur tout le résultat filtré, pas sur la seule page.
- **Traitement groupé** : déplier la liste des opérations concernées avant de valider.
- **Export bancaire** : Banque > Opérations > filtrer > Exporter (CSV avec poste et comptes).
- **Postes par nature** : Budget > Postes par nature > remplir d’après les opérations > relire.
- **Justificatifs non réclamés** : Réglages > Devis et factures > « Les réclamer à partir du ».
- **Justifier un paiement** : Dépenses > la dépense > Associer une opération > Associer.
- **Estimation de fin d’année** : Budget > « Reste de l’année estimé d’après » (3 dernières années
  lissées, par défaut, ou l’an passé seul).
- **Synthèse** : Budget > « En bref », « Pour 100 € gagnés, où va l’argent ? » (5 dernières années),
  évolution par année, cascades du résultat, de l’EBE et de la
  trésorerie > Imprimer.
- **Financeurs** : Budget > Gérer les financeurs > nom et mots du libellé > le graphique et le
  tableau « Qui nous subventionne ? » se mettent à jour.
- **Budget** : Budget > Détail et saisie > saisir les amortissements > comparer
  réalisé, an passé et prévu > pré-remplir l’année suivante >
  ajuster > Enregistrer.
- **Matériel acheté** : Dépenses > la dépense (catégorie d’immobilisation) > Inventaire > Nouvelle fiche
  (plusieurs articles : une fiche chacun ou une seule pour le lot ; la valeur est partagée) ou Rattacher à une fiche existante. Les achats pas encore
  reportés sont listés en haut de l’inventaire.
- **Fiche d’un matériel** : Inventaire > la fiche, en lecture : photo, journal, valeurs (coque, voiles,
  moteur), documents. Chaque changement a sa page, par un bouton : Modifier la fiche, Changer la photo,
  Ajouter au journal (réparation, entretien, contrôle, avec sa facture), Ajouter une valeur, Gérer les
  documents ; on revient ensuite sur la fiche. Une échéance (contrôle,
  péremption) est signalée 60 jours avant sur le tableau de bord.
- **Catégories et flottes** : Inventaire > Catégories et flottes > Nouvelle catégorie, puis Nouvelle
  flotte. Une fiche choisit « Catégorie ou flotte ». Le matériel commun d’une flotte (voiles de
  rechange, dérives) est une fiche de la flotte, en quantité.
- **Composer un objet** : sur la fiche (bateau, zodiac), cadre « Éléments » : Créer un élément, ou
  Rattacher des fiches existantes. Sur un élément, « Détacher ou déplacer ». Un seul niveau ; l’élément
  suit la catégorie et la flotte de l’objet, et garde son journal et ses valeurs.
- **Retrouver une facture ancienne** : sur une valeur ou une ligne du journal, « Enregistrer et chercher
  la facture » > fournisseur, mot ou montant, toutes années confondues > Rattacher. La recherche porte sur
  les dépenses et sur les débits bancaires sans dépense. « Partir d’une facture » (fiche ou Valeurs) crée
  une valeur déjà remplie.
- **Reprendre un inventaire** : Inventaire > Importer (administrateur) > modèles CSV « matériel » et
  « valeurs » (catégories et flottes créées au besoin ; « Fait partie de » compose les objets ;
  « Dépense » rattache une dépense déjà saisie).
- **Amortissements** : Inventaire > Valeurs et amortissements > choisir l’exercice > comparer avec le
  montant saisi au budget > exporter en CSV pour le cabinet.
- **Reprise d’un tableur** : Banque > importer un relevé > Réglages > Reprise de données > déposer
  les fichiers CSV.
- **Ventes d’un outil externe** : Factures > Importer des ventes (administrateur) > choisir l’outil (OuiRésa ou format
  standard) > déposer ses fichiers > Analyser > lire les points à vérifier et les totaux > choisir un
  compte de l’application pour chaque code comptable du fichier (retenu pour les imports suivants) >
  Importer. Chaque commande, ses factures et ses avoirs sont repris, non modifiables ici ; reprendre les mêmes fichiers ne
  crée aucun doublon, et un paiement arrivé plus tard complète la commande. Pour un autre outil : mettre
  ses données au format standard (commandes avec lignes, paiements), ou ajouter un connecteur dans
  `src/lib/domain/connectors/`.
  Ces ventes n’ont ni PDF ni règlement à saisir ici. Celles qui ne sont pas soldées forment un groupe à
  part sur le tableau de bord, avec le reste dû ; il se met à jour au prochain import.
- **Chiffre d’affaires par produit** : Ventes > Chiffre d’affaires : répartition par type de produit,
  compte, mois, meilleurs produits et encaissements par mode ; export CSV. Il se lit avant les
  régularisations de clôture.
- **Rapprocher les encaissements** : Banque > Encaissements : les paiements repris d’un outil externe
  sont reliés aux crédits du relevé (automatique si une seule solution, sinon à choisir) ; la même
  page contrôle les écarts mensuels, les paiements absents de la banque et les factures en double.
  Annuler un lien : détail de l’opération > Annuler le rapprochement.
- **Régularisations de clôture** : Exports > Régularisations de clôture : vérifier les propositions
  (produits constatés d’avance, bons cadeaux), enregistrer ; l’écriture est extournée le lendemain.
- **Modules** : Réglages > Modules : désactiver Banque, Budget, Inventaire, Ventes d’un outil externe ou Régularisations ;
  menus et pages disparaissent, les données restent.
- **Cabinet comptable** : Comptabilité > exercice > Télécharger l’archive complète (écritures, opérations
  bancaires classées et justificatifs).

- **Infobulles** : sur les graphiques du budget et de la banque, survoler (ou toucher) une barre
  affiche les montants ; Échap les ferme. Les mêmes montants figurent toujours dans un tableau.

## Contrôler les données

Réglages, Contrôles (administrateurs). Le tableau de bord signale les anomalies. Chaque anomalie est
expliquée avec ses numéros techniques ; le rapport est affiché tel qu'il serait envoyé, puis envoyé au
mainteneur (si `MAINTAINER_EMAIL` et l'e-mail sont configurés) ou téléchargé.

## Chercher dans les listes

Dépenses, devis et factures, contacts, produits, recettes, catégories et achats prévus ont un champ
« Rechercher » (tous les mots saisis doivent apparaître, sans tenir compte des accents ni des majuscules)
avec un exemple en grisé. Dépenses : catégorie ; devis et factures : statut ; contacts : client ou
fournisseur ; produits : proposés ou masqués ; catégories : dépense ou recette. Les filtres passent par
l'adresse de la page, ils marchent sans JavaScript.

## Réglages et sauvegardes

- Réglages : vue d’ensemble (e-mail, sauvegardes, nouvelle version), puis menu latéral.
- « Vérifier les mises à jour », en bas de la vue d’ensemble, interroge le projet sans attendre le
  délai d’un jour.
- Mettre à jour : Réglages > « Mettre à jour » > mot de passe. La page « Mise à jour » indique que
  l’installation est en cours, puis son résultat, avec le journal en cas d’échec.
- Restaurer : Réglages > Sauvegardes > choisir le fichier > garder ou non les comptes actuels >
  saisir RESTAURER.
