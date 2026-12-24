# Contrôle des encaissements : écart entre les ventes et la banque

Écrit le 2026-12-24, après une analyse de l’écart mensuel carte de 2026 (Banque > Encaissements > Contrôles).
Il explique ce que la page calcule, ce qui a faussé les chiffres de 2026 et ce qui a été corrigé.

## Ce que la page compare

- **Côté ventes** : les paiements de l’outil de vente externe (OuiRésa), mois de la date du paiement.
- **Côté banque** : les crédits du compte courant reconnus par leur libellé (`REMISE CB …`, `REM DE n CHEQ…`).
- L’écart du mois est la banque moins les paiements ; l’écart **cumulé** s’additionne depuis le premier mois
  où l’outil de vente a des paiements du mode. Au-delà de 2 000 € (valeur absolue), la ligne passe en « à vérifier ».
- Une remise déposée en début de mois couvre souvent des paiements du mois précédent : un écart d’un mois seul
  n’est pas une anomalie ; seul le cumul doit rester proche de zéro.

## Ce qui a changé (v0.1.38)

1. **Rien n’est écarté en silence.** Le tableau compte toutes les remises, y compris celles marquées « ignorées »,
   et tous les paiements, y compris ceux rattachés « par lot » (source `BATCH`). Une phrase au-dessus du tableau
   donne leur nombre et leur montant pour l’année affichée.
2. **Tous les modes.** Un tableau « Cumul de l’année par mode de paiement » liste carte, chèque, chèque-vacances,
   virement, espèces, autre et compte client : nombre, montant, et ce qu’aucune opération bancaire n’explique encore.
   Cette dernière colonne ne s’applique qu’aux modes qui passent par une ligne du relevé (carte, chèque,
   chèque-vacances, virement) ; pour les autres elle indique « sans objet » (les espèces se contrôlent dans
   Espèces et chèques).
3. **Alignement.** Une colonne dont les cellules sont alignées à droite aligne aussi son en-tête
   (`components/ui/DataTable.svelte`, pour tous les tableaux).
4. **Rapprochement des remises.** Voir ci-dessous.

## Constat sur les données de 2026

L’écart cumulé affiché atteignait −9 453 € en mai et −2 154 € fin novembre. Les causes :

- 16 remises CB (8 560 €) avaient été marquées « ignorées » le 11-12 décembre au soir ou le 12 au matin (les sauvegardes
  de la base montrent l’état avant et après), pendant la reprise de l’historique. « Ignorer » sort une ligne
  du relevé de la liste « à traiter » et ne crée aucune écriture : la remise disparaissait du contrôle.
- 35 paiements (6 038,50 €) avaient été rattachés « par lot » à 3 de ces remises, sans lien de montant ni de date
  (30 paiements d’août pour une remise de 165,50 €) : ils sortaient du tableau d’un autre mois.
  Le tableau ne le disait pas, et les mois se décalaient d’autant.
- 48 paiements étaient liés à une remise datée de plus de 10 jours **avant** eux (un paiement du 20 novembre à une
  remise du 3 août), 83 à une remise de plus de 30 jours après eux. Une remise ne peut pas contenir un paiement
  pris après elle.

Le total, lui, était presque juste : la banque dépassait les paiements de 437 € sur l’année.

## Cause : le rapprochement par lot

`matchCredits` (`src/lib/domain/payment-matching.ts`) regroupe les paiements de même mode et de même montant en
« genres » interchangeables. Le genre était jugé atteignable si **un seul** de ses paiements tombait dans la fenêtre
de dates de la remise ; ensuite, la prise retenait les plus anciens du genre, quelle que soit leur date.
Des paiements de novembre se rattachaient donc à une remise d’août, et les paiements d’août restaient sans remise.
Le rapprochement restait exact au centime, ce qui masquait l’erreur.

**Correction.** Dans un genre, seuls les paiements non encore pris **et** dans la fenêtre de la remise sont
disponibles, pour le calcul des combinaisons comme pour la prise. La fenêtre va de `daysBefore` jours avant la remise
(10 pour la carte, 60 pour les chèques) à 1 jour après (un paiement saisi le soir peut figurer dans la remise du
lendemain). Si la fenêtre habituelle ne donne rien, la recherche s’élargit à 60 jours puis un an, toujours vers le
passé. Tests : `tests/unit/payment-matching.test.ts` (deux cas ajoutés), `tests/integration/payment-matching.test.ts`.

## Remise en état de la base de dev (2026-12-24)

Sauvegarde préalable : `_data_banque/sauvegarde/dev-avant-rapprochement-cartes-2026-12-24.sql.gz`.
Essai d’abord sur une copie, puis sur la base de dev :

1. suppression des liens (rapprochements sans cible) des remises CB 2026 et de leur rattachement aux paiements ;
2. paiements carte de 2026 remis « non rapprochés » (liens automatiques et par lot) ;
3. 16 remises « ignorées » rétablies ;
4. rapprochement automatique relancé avec le code corrigé.

Résultat : 332 remises rapprochées sur 343, toutes exactes au centime, aucun paiement lié à une remise antérieure
de plus d’un jour (30 liens à un jour d’écart, tolérés), plus aucun lot, 16 liens à plus de 30 jours (délais de dépôt longs).
Écart annuel inchangé : +437 € (la banque dépasse les paiements).

## Ce qui reste à expliquer

- 11 remises (3 669 €) n’ont aucun paiement correspondant. Elles annoncent 36 paiements (somme des `NB`).
- 17 paiements carte (3 232 €), dont ceux de septembre à décembre, n’ont aucune remise.
- Il manque donc une vingtaine de paiements dans l’export de l’outil de vente : sans doute des ventes faites hors de
  l’outil (à confirmer avec l’association), ou un export incomplet. À rapprocher à la main une fois retrouvés.

## À retenir pour l’exploitation

- N’ignorez pas une remise de carte ou de chèques : l’argent est réel. Si une remise n’a pas de paiement, la laisser
  dans « sans correspondance » et chercher les paiements manquants.
- Un rapprochement « par lot » (source `BATCH`) n’est pas fait par l’application : il vient d’une manipulation des
  données. Il reste compté dans le tableau et signalé.
- Après un nouvel import de paiements, relancer « Rapprocher automatiquement » ; les propositions montrent les
  groupes retenus avant validation.
