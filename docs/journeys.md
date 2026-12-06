# Parcours

- **Facture à payer** : Dépenses > Ajouter > fichier, informations, « reste à payer ». Elle
  apparaît dans le tableau de bord jusqu’au paiement.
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
- **Choisir soi-même** : sur une dépense, « Choisir une autre opération » (recherche par libellé ou montant) ; sur
  une opération, « Choisir moi-même une ou plusieurs factures » avec le total en direct.
- **Règles** : Banque > Règles > chercher > cliquer une ligne (ou Nouvelle règle) > voir les opérations concernées >
  cocher > enregistrer.
- **Longues listes** : opérations et dépenses par pages de 50 ; les opérations se filtrent aussi par
  année. L’export porte sur tout le résultat filtré, pas sur la seule page.
- **Traitement groupé** : déplier la liste des opérations concernées avant de valider.
- **Export bancaire** : Banque > Opérations > filtrer > Exporter (CSV avec poste et comptes).
- **Postes par nature** : Budget > Postes par nature > remplir d’après les opérations > relire.
- **Justificatifs non réclamés** : Réglages > Devis et factures > « Les réclamer à partir du ».
- **Justifier un paiement** : Dépenses > la dépense > Opération bancaire > Associer.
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
- **Reprise d’un tableur** : Banque > importer un relevé > Réglages > Reprise de données > déposer
  les fichiers CSV.
- **Cabinet comptable** : Comptabilité > exercice > Télécharger l’archive complète (écritures, opérations
  bancaires classées et justificatifs).

- **Infobulles** : sur les graphiques du budget et de la banque, survoler (ou toucher) une barre
  affiche les montants ; Échap les ferme. Les mêmes montants figurent toujours dans un tableau.

## Contrôler les données

Réglages, Contrôles (administrateurs). Le tableau de bord signale les anomalies. Chaque anomalie est
expliquée avec ses numéros techniques ; le rapport est affiché tel qu'il serait envoyé, puis envoyé au
mainteneur (si `MAINTAINER_EMAIL` et l'e-mail sont configurés) ou téléchargé.
