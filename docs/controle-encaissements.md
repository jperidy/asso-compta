# Contrôle des encaissements : écart entre les ventes et la banque

Écrit le 2026-12-24, après une analyse de l’écart mensuel carte de 2026 (Banque > Encaissements > Contrôles).
Il explique ce que la page calcule, ce qui a faussé les chiffres de 2026 et ce qui a été corrigé.

## Le mécanisme en bref (état au 2026-12-26)

Les sections suivantes racontent comment on y est arrivé, audit par audit. Le rapprochement fonctionne aujourd'hui ainsi
(`matchCredits`, `src/lib/domain/payment-matching.ts`, appelé par `src/lib/server/services/payment-matching.ts`).

1. **Lecture du relevé.** Chaque crédit non traité du compte courant est classé par son libellé : remise carte (avec le
   nombre `NB` de transactions et le contrat commerçant), remise de chèques (avec le nombre de chèques), chèques-vacances,
   virement. Les paiements candidats sont ceux de l'outil de vente externe et ceux du comptoir, pas encore rapprochés.
2. **Canal.** Un premier passage, sur ce qui est certain, apprend quel canal (« En ligne », « Au comptoir »…) chaque
   contrat commerçant porte (5 rapprochements au moins, 80 % du même canal) ; ensuite, un paiement d'un autre canal n'est
   plus proposé à ce contrat. Rien n'est écrit en dur : l'application reste valable pour une autre association.
3. **Niveaux, du plus strict au plus lâche**, chacun cherché seulement si les précédents n'ont rien donné pour la remise :
   la veille ouvrée (week-ends et jours fériés exclus, la banque ne crédite pas ces jours-là ; le Vendredi saint est
   crédité), puis le délai habituel (10 jours avant à 1 jour après pour une carte, 60 jours pour un chèque ou un
   virement), puis un paiement saisi après la remise (jusqu'à 30 jours pour une carte, 15 pour un chèque), puis
   60 jours et un an avant. À chaque
   niveau, le nombre annoncé de transactions, puis moins (une vente payée avec deux cartes : cartes seulement).
4. **Rapprochement automatique**, seulement aux deux premiers niveaux : une remise qui n'a qu'un groupe possible est
   rapprochée ; s'il y en a plusieurs, le plus probable (sans priver une autre remise des mêmes jours de tout groupe,
   puis le plus de paiements, le moins de dates, le plus près en jours ouvrés). Les remises sont lues dans l'ordre des
   dates, puis des numéros, pour que les mêmes données donnent toujours les mêmes liens.
5. **Propositions**, jamais rapprochées sans un clic, sur la page Banque > Encaissements :
   - « À choisir » : plusieurs groupes au même total, ou un seul mais à un niveau lâche (saisi après la remise, ou bien
     avant) ;
   - « À rapprocher ensemble » : deux remises proches que seul un paiement réparti entre elles explique ;
   - « À un écart près » : une remise que rien n'explique au centime, dont un groupe s'approche à 1 € près ; l'écart
     validé est comptabilisé en 658 ou 758 ;
   - ces deux recherches regardent d'abord le délai habituel, puis, à défaut, les paiements saisis jusqu'à 30 jours
     après la remise (pour l'écart près, d'un même jour seulement), marqués comme tels ;
   - « Virements déjà traités, à rapprocher » : un virement comptabilisé ou ignoré depuis le relevé que l'outil de vente
     a aussi enregistré.
6. **Lecture d'ensemble** des propositions des trois premières cartes (`src/lib/domain/joint-matching.ts`) : les
   combinaisons qui expliquent le plus de remises, chaque paiement une fois, disent lesquelles peuvent être vraies ensemble.
   Une option qui n'entre dans aucune est retirée, une combinaison unique est signalée, des remises qui ne peuvent pas
   être toutes justes se nomment l'une l'autre. Rien n'est rapproché sans un clic.
7. **Chèques-vacances** : comptés au 5118 jusqu'au virement de l'ANCV, rapprochés à part, commission retenue comptabilisée en 6278.

Où c'est gardé : le paiement importé pointe vers la ligne (`SalesPayment.transactionId`, avec `linkSource` : `AUTO`,
`MANUAL`, `GROUP` pour une grappe, `GAP` pour un écart, `BATCH` pour les liens « par lot » d'avant l'application) ; un
paiement du comptoir par un `BankMatch` portant sa vente. La seconde remise d'une grappe a un `BankMatch` vers la première
(`groupedWithId`). Une écriture n'est passée que pour un écart (658 / 758), une remise de chèques gardés en caisse
(512 / 5112) ou une commission (6278) : l'encaissement de la vente est déjà au 512. Les décisions manuelles sur une
grappe ou un écart restent au journal d'activité (`BANK_GROUP`, `BANK_UNGROUP`, `BANK_GAP`), affiché sur le détail de
l'opération ; « Annuler le rapprochement » défait tout, contre-passe les écritures et défait la grappe entière.

Les seuils (délais, 30 jours, 3 jours entre deux remises d'une grappe, 1 € d'écart, 5 rapprochements et 80 % pour le
canal) sont des constantes du code, mesurées sur les données de 2026 : chaque section ci-dessous dit pourquoi.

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

## Cause : un repli trop permissif (audit du 2026-12-25)

Même avec les dates respectées, la phase « une seule solution possible » appliquait dès le premier passage un repli large : fenêtres de 60 jours puis un an, puis **n’importe quel nombre de paiements**, sans tenir compte du `NB` du libellé. Une remise dont les paiements avaient déjà été pris se rabattait sur n’importe quel groupe de n’importe quelle taille faisant son montant, et volait ceux d’une autre. 16 remises rapprochées portaient ainsi un nombre de paiements différent du `NB` annoncé (`NB0003` pour 10 paiements, par exemple).

**Correction.** Trois niveaux de rigueur, du plus strict au plus large : (0) délai habituel et `NB` annoncé ; (1) délais de 60 jours puis un an avec le `NB` ; (2) n’importe quel nombre. Chaque niveau règle d’abord ce qui est certain (une seule solution), puis, pour le rapprochement « les plus anciens d’abord », les choix restants dans l’ordre des dates, **avant** que le niveau suivant puisse prendre quoi que ce soit. Sur la copie : écarts de `NB` de 16 à 2, mais 11 remises (4 650 €) et 29 paiements (4 214 €) restent sans correspondance, contre 11 et 17 avec la seule correction des dates.

Le résidu dépend donc de la méthode : le rapprochement glouton ne suffit pas à le trancher. Pour savoir s’il existe une répartition complète, un programme linéaire en nombres entiers (tous les paiements, toutes les remises, `NB`, fenêtre de 10 jours, paiements « fantômes » autorisés) a été essayé : il n’a pas convergé en 10 minutes et son meilleur résultat était moins bon que le glouton. Ce que les données établissent sans solveur : les remises annoncent 765 paiements (`NB`), l’outil de vente en compte 755 ; la banque dépasse les paiements de 437 €. Une dizaine de paiements au moins manquent donc dans l’export.

## Paiements fractionnés et ventes au comptoir (2026-12-25)

- **Fractionnement.** La banque compte des transactions de carte, l’outil de vente des paiements : quelqu’un qui règle
  avec deux ou trois cartes est un paiement et plusieurs transactions. Une remise contient donc **au plus** le `NB`
  annoncé de paiements, jamais plus. Le rapprochement cherche d’abord exactement `NB` paiements, puis moins (cartes
  seulement : un chèque ou un virement ne se fractionne pas), d’abord dans le délai habituel, puis dans les délais longs.
  À égalité de montant, il garde le groupe qui a le plus de paiements. Le montant doit rester exact au centime.
- **Ventes au comptoir.** Les paiements saisis dans l’application (identifiant négatif dans la liste interne) et ceux
  d’un outil externe forment un seul lot : ils partagent le `NB`, les montants et les dates d’une même remise.
  Un paiement comptoir et un paiement OuiRésa peuvent donc être dans la même remise.
- **Sur les données de 2026** : 328 remises sont exactes en nombre, 3 s’expliquent par un fractionnement, 1 reste
  incohérente (`NB0000`, libellé sans nombre). Le fractionnement ne suffit donc pas à expliquer l’écart de 10 entre
  les 765 transactions de la banque et les 755 paiements de l’outil de vente.
- **Résidu avec cette version (avant la séparation par canal)** : 11 remises (4 473 €, `NB` total 35, dont 8 remises de mars à mai et juillet, souvent
  de petits montants) et 28 paiements (4 036 €, surtout d’août à octobre). Aucun crédit bancaire de même montant sous un
  autre libellé ne correspond à ces paiements : ils ne sont pas rapprochables par un autre moyen que la saisie manuelle.

## Canal de vente et saisie tardive (2026-12-25, audit par trois experts)

Constats sur les données de 2026 :

- Le **canal** d'un paiement (colonne « Détail » de l'export : « En ligne », « Au comptoir ») détermine le **contrat
  commerçant** de la remise (`REMISE CB <contrat> - NB…`) : la banque tient un contrat par site de vente en ligne et un
  par terminal. Avant correction, 32 paiements étaient rattachés à une remise d'un autre canal.
- Côté en ligne, une répartition complète existe : 278 paiements pour 158 remises, une seule remise sans paiement
  (70,00 € le 21 décembre, `NB0001`) : c'est exactement l'écart de +70 € de décembre. Côté comptoir, l'écart restant
  (367 €) est de l'ambiguïté plus qu'une erreur : des ventes au terminal ne sont probablement pas saisies dans l'outil
  de vente (les remises du comptoir annoncent 488 transactions pour 477 paiements).
- Certains paiements du comptoir sont saisis après la remise (jusqu'à plusieurs semaines).

**Correction** (`matchCredits`, `src/lib/domain/payment-matching.ts`) :

- **Canal ↔ contrat appris, pas codé en dur** : l'application sert d'autres associations, avec d'autres contrats et
  d'autres libellés de canal. Une première passe ne garde que les rapprochements certains (une seule solution, délai
  habituel) ; un contrat est lié à un canal quand au moins 5 de ses paiements sont connus et que 80 % ou plus portent le
  même canal. Ensuite, une remise d'un contrat lié n'accepte que les paiements de ce canal ou sans canal. Un contrat
  non appris, un paiement sans canal (vente saisie dans l'application) ou une source sans colonne « Détail » ne sont
  pas restreints : sans information, le comportement est celui d'avant.
- **Saisie tardive (cartes)** : après le délai habituel (10 jours avant, 1 jour après), un deuxième niveau accepte un
  paiement saisi **jusqu'à 30 jours après la remise**, avant tout élargissement vers le passé. Pour ne pas créer d'effet
  de bord, ce niveau n'est atteint que pour ce qui n'a pas pu être réglé au délai habituel, et un paiement saisi
  après la remise compte double dans le choix entre plusieurs groupes (le plus proche, le plus probable, d'abord).
  Les chèques et les virements ne sont pas concernés.
- Six niveaux au total, par paires (nombre annoncé, puis moins) : délai habituel, saisie tardive, délais longs.

Résultat sur la copie, rejouée à partir de zéro : **333 remises rapprochées sur 343**, les 278 paiements « En ligne »
sur le contrat en ligne, plus aucun lien entre canaux (182 + 272 « Au comptoir » sur les deux terminaux). Restent
10 remises (4 160 €) et 23 paiements (3 723 €), tous du comptoir, sauf la remise de 70 € en ligne. Sur les 732 paiements
liés, 43 le sont à une remise antérieure (13 à plus d'un jour, 29 jours au plus) : ce sont les saisies tardives, à
relire au besoin dans les propositions. Les remises vides se regroupent autour du 24 avril et des 13 à 20 juillet :
sans doute des jours de ventes au terminal non saisies.

À demander : la liste des transactions de télécollecte des terminaux pour ces dates ; le journal des remboursements
du terminal ; la référence 404931, qui porte deux lignes de commission (−0,73 € chacune, 30 avril) ; deux virements de
1 448,00 € le 6 juillet de payeurs différents (double encaissement possible) ; deux virements ANCV (117,00 € et
1 208,96 €) qu'aucun sous-ensemble des 7 chèques-vacances libres ne explique (peut-être des chèques de 2025).

## Le groupe le plus probable, et rien d'automatique aux niveaux lâches (2026-12-25, second audit)

Deuxième tour d'audit (un expert en algorithmique, un expert-comptable) sur ce qui restait :

- **Un total exact prouve peu en été.** En remplaçant chaque remise par un faux montant, un groupe d'au plus `NB`
  paiements le fait exactement dans 54 % des cas en juillet-août (fenêtre habituelle), 67 % avec la saisie tardive,
  contre 3 à 4 % le reste de l'année. Les liens des niveaux tardifs et longs étaient presque tous faux (paiements de
  deux à huit semaines plus tard ou plus tôt), et ils privaient les bonnes remises de leurs paiements.
- **« Les plus anciens d'abord » était le mauvais choix.** Hors été, 94 % des remises sûres à plusieurs paiements ne
  contiennent que des paiements d'un seul jour : un terminal remet la journée, la banque la crédite le jour ouvré
  suivant. Prendre des paiements vieux de 6 à 10 jours vidait les remises suivantes en cascade.
- **Par journée, presque tout tombe juste.** L'expert-comptable a comparé, par canal et par date de remise, la somme des
  remises et celle des paiements pris depuis la remise précédente : le canal en ligne tombe juste chaque jour (sauf le
  21/12, export arrêté au 12/12) ; au comptoir, l'écart annuel de 367 € tient en quelques journées.

**Corrections** (`matchCredits`) :

- un premier niveau « veille » : paiements du jour ouvré précédent (le vendredi et le week-end pour une remise du
  lundi), avant le délai habituel ; pas de « moins de paiements » à ce niveau, un paiement fractionné étant rare ;
- parmi plusieurs groupes, le plus probable : d'abord celui qui ne laisse aucune autre remise des mêmes jours sans
  groupe possible, puis le plus de paiements, puis le moins de jours différents, puis le plus près de la remise en
  jours ouvrés (un paiement saisi après la remise coûte le plus) ;
- **aucun lien automatique** aux niveaux « saisie tardive » (jusqu'à 30 jours après la remise) et « délais longs » (60
  jours, un an) : ce qu'ils trouvent est proposé dans « À choisir », avec la raison, même quand c'est la seule
  solution ; les grappes sont cherchées parmi ce que les niveaux automatiques laissent.

Mesuré par l'expert sur un banc simulé (dates et montants réels du comptoir, bruit de ventes non saisies et de saisies
tardives) : précision des liens de 0,64 à 0,86. Sur la copie, rejouée à partir de zéro : les liens à un paiement saisi
après la remise passent de 43 à 11, et 89 % des remises à plusieurs paiements ne contiennent plus qu'un seul jour
(environ la moitié avant).

**Ordre des lignes.** La base et sa copie donnaient des résultats un peu différents à partir des mêmes données : la
propagation des solutions uniques suivait l'ordre dans lequel la base renvoie les lignes d'une même date. Les lignes sont
maintenant triées (date, puis identifiant) : même données, mêmes liens (vérifié sur les deux bases, empreinte identique).

**Base de dev réelle, rejouée le 2026-12-25** (sauvegarde `dev-avant-rapprochement-probable-2026-12-25.sql.gz`) :
329 remises rapprochées automatiquement, 11 propositions dans « À choisir » (saisie tardive ou paiement ancien, dont
5139, 5238, 158 et 5431), 3 remises sans rien (les deux d'avril, proposées ensemble, et 5008), 39 paiements libres
(4 695,81 €).

Restent, avec les explications des audits (à vérifier sur les pièces) :

- 5008 (18/06, 40 €), 5118 (13/07, 179 €, ventes du dimanche 12/07) et une partie de 5138 (15/07, 277,50 €) : ventes
  au terminal sans doute non saisies, ou débit en double (252,50 € d'une commande payée aussi en chèques-vacances) ;
- 158 (14/09, 924 €) : trois paiements du 12/09 font 924,50 €, un écart de saisie de 0,50 € ;
- 5237 et 5238 (04/08) : 5237 annonce 7 transactions pour 8 paiements du 03/08, dont deux de 8 € du même client en un
  seul passage de carte ; sans règle « un passage pour plusieurs paiements d'un foyer », 5237 prend les paiements de 5238 ;
- 5119, 5118, 114, 182 : des paiements saisis dans l'outil de vente à une autre date que la vente (commandes de régate
  du 11/07 saisies le 24/07, commandes du 07/09 saisies le 22/09), ou un paiement de 10 € saisi « espèces » au lieu de
  « carte » : à corriger dans l'outil de vente ;
- 5431 (21/12, 70 €, en ligne) : arrivera avec le prochain export.

Pistes non encore construites, par ordre de gain (les propositions « à un écart près » sont faites, voir plus bas) : tableau
d'écart par journée de télécollecte et par canal ; règle « foyer » (plusieurs paiements d'un même client le même jour
pour un passage) ; liste « à corriger dans l'outil de vente » ; état de rapprochement au 31/12 ; résolution conjointe
des remises d'un même jour. Pièce qui trancherait presque tout : le relevé détaillé des transactions carte par contrat
(portail de la banque acquéreuse), et à défaut les tickets de télécollecte des terminaux pour les jours cités.

## Remises à rapprocher ensemble (2026-12-25, deux audits)

Cas relevé : le 24 avril, deux remises du comptoir de 110,00 € (`NB0002`, un terminal) et 64,00 € (`NB0001`, l'autre)
n'ont aucun paiement, alors que deux paiements de 87,00 € du 23 avril, de deux commandes différentes, sont restés seuls.
Les totaux sont égaux (174,00 €) et seule une répartition tient : l'une des ventes de 87 € a été réglée en deux
transactions, 23 € et 64 €, sur deux terminaux ; la remise de 110 € contient 87 € + 23 €. Le rapprochement remise par
remise ne pouvait pas le voir : un paiement entier y tombe toujours dans une seule remise.

Ce que les audits ont établi :

- OuiRésa enregistre un acompte et un solde comme deux paiements (100 commandes à deux paiements, 13 à trois en 2026), et
  un paiement à plusieurs cartes en plusieurs lignes : ces cas sont déjà rapprochés normalement. Un paiement réparti sur
  deux remises est donc d'abord une **anomalie de saisie** ; le mieux est de corriger le paiement dans l'outil de vente
  (deux lignes) et de réimporter.
- Le cas d'avril résiste au hasard : deux paiements du comptoir tirés au hasard font 174,00 € dans 0,09 % des cas, et
  aucun prix ni aucune vente de 23 € ou de 64 € n'existe. Une erreur de saisie (ventes de 110 € et 64 € saisies
  2 × 87 €) donnerait les mêmes chiffres : seuls les tickets du terminal tranchent.

**Règle** (`findClusters`, `src/lib/domain/payment-matching.ts`), appliquée aux remises carte restées sans paiement et aux
paiements carte restés libres (hors ceux qu'une remise « à choisir » pourrait prendre) :

- deux remises seulement, à 3 jours d'écart au plus, du même canal ;
- un seul paiement à cheval sur les deux, et **exactement** `NB1 + NB2 − 1` paiements (le paiement partagé compte une
  transaction dans chaque remise) ; « au plus » laissait passer des coïncidences (risque mesuré : 2,8 % de grappe due au
  hasard, 0,3 % avec le nombre exact) ;
- chaque remise est remplie exactement : ses autres paiements sont proches d'elle (même fenêtre que le rapprochement
  habituel), et la part du paiement partagé est positive dans chacune ;
- c'est la **seule** répartition possible, et aucun sous-ensemble des paiements ne fait déjà le total de l'une des
  remises ; une remise ou un paiement réclamé par deux grappes n'est pas proposé.

**Validation** (Banque > Encaissements > « À rapprocher ensemble ») : la page montre les deux remises, les paiements et
la répartition supposée ; « Rapprocher ensemble » demande une raison (vente réglée en plusieurs transactions, montant
saisi autrement qu'au terminal, autre raison à préciser). Les paiements sont reliés à la première remise, la seconde
pointe vers elle (`BankMatch.groupedWithId`) ; aucune écriture n'est passée, l'encaissement de la vente étant déjà au 512. Le journal d'activité garde qui, quand, les montants, la répartition et la raison ; il s'affiche sur le détail des
deux opérations, comme l'annulation : défaire l'une des remises défait le groupe, et cela aussi est tracé.

Sur la copie : une seule grappe proposée, celle d'avril. Les grappes de juillet qui apparaissaient avec des fenêtres plus
larges étaient des coïncidences (quatre à sept paiements d'août pris parmi vingt-trois).

Non retenu pour l'instant : chercher les grappes avant les niveaux tardifs et longs (plus de grappes retrouvées dans les
simulations, mais il faut pouvoir refuser une grappe et laisser le rapprochement automatique en attente) ; garder la part
de chaque paiement dans chaque remise ailleurs qu'au journal.

## Remises à un écart près (2026-12-25)

Cas relevé : la remise de 924,00 € du 14/09 (`NB0003`) n'a aucun groupe au centime près dans le délai habituel ; trois
paiements du 12/09 restés seuls font 924,50 €. Un montant saisi autrement dans l'outil de vente qu'au terminal est le plus
probable.

**Règle** (`nearMissCents`, `src/lib/domain/payment-matching.ts`), appliquée après tout le reste, aux remises carte et
chèque qui n'ont aucun groupe aux niveaux automatiques et ne sont pas dans une grappe, et aux paiements que rien ne
réclame (ni rapprochement, ni « À choisir » aux niveaux automatiques, ni grappe) : un groupe du délai habituel, avec le
nombre de transactions annoncé (1 à 3 s'il n'est pas annoncé), dont le total s'écarte de la remise de 1 € au plus et pas
de zéro. Les groupes sont montrés du plus petit écart au plus grand. Rien n'est rapproché seul.

**Choix du seuil**, mesuré sur la copie de la base de dev (14 remises carte 2026 encore inexpliquées) :

| Écart permis | Remises proposées                  | Coïncidences (montants décalés au hasard) | Attendues par hasard |
| ------------ | ---------------------------------- | ----------------------------------------- | -------------------- |
| 0,50 €, 1 €  | 1 (924 €, −0,50 €)                 | 1,1 %, 1,8 %                              | 0,2                  |
| 2 €, 3 €     | 2 (+ 286,50 €, +2 €)               | 7,1 %, 8,6 %                              | 1 à 1,2              |
| 5 €          | 3 (+ 245 €, +5 €, sur trois dates) | 13,6 %                                    | 1,9                  |

Au-delà de 1 €, les trouvailles en plus ne dépassent pas ce que le hasard donne ; 1 € est retenu. La coïncidence se
mesure en décalant le montant des remises inexpliquées (vingt décalages de 4 € à 73 €, en plus et en moins) et en comptant
les groupes que la règle trouve encore.

**Validation** (Banque > Encaissements > « À un écart près ») : la page montre la remise, les paiements et l'écart
(« la banque a reçu » ou « il manque en banque »). Corriger le montant dans l'outil de vente et réimporter est préféré.
Sinon, « Rapprocher avec l'écart » demande d'où vient l'écart, relie les paiements (`linkSource` `GAP`) et comptabilise
l'écart au journal BQ, en 658 s'il manque en banque, en 758 si elle a reçu plus, pour que le 512 reste égal au relevé.
Le journal d'activité (`BANK_GAP`) garde qui, quand, les montants et l'explication. Défaire le rapprochement
contre-passe l'écriture d'écart.

## Écart près et grappes en saisie tardive (2026-12-26)

Le directeur s'occupe parfois de l'administratif quelques jours après la vente : la personne paie au terminal, puis la
facture et le paiement sont saisis dans OuiRésa plus tard, à la date de saisie. Le paiement est alors daté **après** la
remise. Le rapprochement le cherchait déjà jusqu'à 30 jours après la remise, en proposition dans « À choisir » ; l'écart
près et les grappes ne regardaient que le délai habituel.

**Règle** : quand le délai habituel ne donne rien, les deux recherches reprennent avec les paiements datés jusqu'à
30 jours après la remise (cartes seulement), et la proposition est marquée « saisie après la remise ».

- **Écart près** : en saisie tardive, seuls les groupes de paiements **d'un même jour** sont proposés. Les ventes d'une
  journée sont saisies ensemble ; un groupe de plusieurs dates est presque toujours une coïncidence.
- **Grappes** : la seconde recherche porte sur les remises et les paiements que la première a laissés.

**Mesures** sur la copie de la base de dev (14 remises carte inexpliquées, montants décalés vingt fois au hasard) :

| Recherche                                  | Coïncidences | Trouvailles réelles en plus                                  |
| ------------------------------------------ | ------------ | ------------------------------------------------------------ |
| Écart près, délai habituel                 | 1,8 %        | —                                                            |
| Écart près, saisie tardive, toutes dates   | 17,9 %       | 1 (1 795,81 €, 7 paiements sur 4 dates, 8 groupes possibles) |
| Écart près, saisie tardive, une seule date | 2,5 %        | 0                                                            |
| Grappes, saisie tardive                    | 0            | 0                                                            |

Sans la contrainte d'une seule date, le risque est multiplié par dix et la seule trouvaille (la remise de 1 795,81 € du
15/07) est du type que le hasard donne : elle est écartée. Avec la contrainte, le risque reste celui du délai habituel.
Sur les données actuelles, l'extension ne trouve rien de nouveau ; elle servira quand une journée entière est saisie en
retard avec un montant mal tapé, ou en retard et répartie sur deux terminaux.

## Revue par un expert des écritures de la Banque Populaire Grand Ouest (2026-12-26)

Relecture du mécanisme par un agent expert des relevés BPGO, sur les données de la copie (agrégats seulement) et sur le
tarif professionnel BPGO 2026 (dates de valeur, location du TPE, impayés) et le plan de comptes de l'ANC.

Ce qui est confirmé :

- `NB` est le nombre de transactions de la télécollecte : 325 des 329 remises rapprochées ont autant de paiements, les
  autres moins (ventes payées en plusieurs transactions), jamais plus. La référence après `/` n'est pas séquentielle et
  revient après un an ou deux : elle ne sert qu'à relier la remise à sa commission. Il y a **trois** contrats
  commerçants (un par terminal et un pour la vente en ligne), chacun télécollecté chaque nuit : une remise est la
  recette d'un jour d'un contrat, et le lundi en porte jusqu'à trois.
- Les remises carte sont **brutes** : toutes les remises rapprochées égalent au centime la somme de leurs paiements. La
  commission est débitée à part, le même jour (une fois le lendemain), sous la même référence :
  `COM CB <contrat> - NB0003/182587` pour `REMISE CB <contrat> - NB0003/182587` (1 523 remises, 1 523 commissions). Une
  règle de l'association la passe en 627. Le loyer du terminal (26,00 € HT + 5,20 € de TVA) est passé TTC en 6135, la TVA
  n'étant pas récupérable : c'est juste.
- `REM DE n CHEQUE(S)` : `n` est le nombre de chèques. Le délai jusqu'à un an avant la remise couvre les chèques gardés
  longtemps (jusqu'à 85 jours mesurés).
- 658 et 758 conviennent à un écart de règlement inexpliqué ; un compte d'attente (471) non, il doit être soldé. Un prix
  faux se corrige dans l'outil de vente.

Ce qui a été corrigé :

- **Jours fériés.** La banque ne crédite aucune remise un jour férié (aucune de 2021 à 2026, sauf une ligne de 2022) :
  le lendemain d'un férié porte la recette de la veille et du férié. Le calcul des jours ouvrés ne sautait que les
  week-ends ; il saute maintenant les fériés de métropole (`publicHolidays`, celui du temps de travail), sans le Vendredi
  saint, que la banque crédite. Sur la copie, un seul lien change : deux paiements identiques de 169,50 € autour du lundi
  de Pâques, échangés entre deux remises du même contrat, sans effet.
- **Chèques saisis après leur remise.** Une remise de 11 chèques porte un chèque saisi 8 jours après le dépôt. Le niveau
  « saisi après la remise » et l'écart près tardif s'appliquent maintenant aux chèques, jusqu'à 15 jours, en proposition
  seulement. Aucune nouvelle proposition sur la copie.
- **Écart ou commission.** Puisque la commission est à part, un écart sur une remise carte vient de l'outil de vente.
  Si une remise n'a pas sa ligne de commission (même contrat, même référence, du jour même à 4 jours après, pour un week-end suivi d'un férié) alors que le
  relevé en porte d'autres, la proposition d'écart le signale, et un manque de 0,2 % à 0,6 % de la remise (la taille
  d'une commission) est refusé en écart de règlement : il relève des frais bancaires (627). Sans aucune ligne de
  commission au relevé (une autre banque, une facturation mensuelle), rien n'est vérifié : l'application reste générique.

Pistes relevées, non construites : signaler les impayés (carte ou chèque, débits contenant `IMPAY` ou `REJET` ; rouvrir
la créance du client, 411 au débit et 512 au crédit, et passer les frais de 50 € du tarif en 627, pas en 658) ;
contrôler chaque remise contre sa commission (remise sans commission, référence à deux commissions, deux remises
identiques à un jour près : télécollecte en double). À faire trancher par le cabinet : 627 ou 6278 pour les commissions
carte ; le 26 décembre, sans opération en 2023-2025, comme jour non crédité.

## Propositions lues ensemble (2026-12-26)

Jusqu'ici, chaque remise de « À choisir », des grappes et des écarts près recevait ses options seule, sans voir celles des
autres : deux remises pouvaient se voir proposer le même paiement. Le rapprochement automatique, lui, regardait déjà
l'ensemble (une remise à une seule possibilité la prend et la retire aux autres, et le groupe le plus probable ne vide pas
une remise voisine).

**Méthode.** Toutes les options de toutes les remises restantes sont lues ensemble (les paiements de même montant restent
interchangeables dans les dates de chaque remise ; une grappe compte pour ses deux remises). La recherche garde les
combinaisons qui expliquent le plus de remises sans prendre deux fois un paiement, remise par remise parmi celles qui
partagent des paiements (au plus 60 options par remise, 200 combinaisons, sinon le groupe est laissé tel quel). Puis :

- une option qui n'entre dans aucune de ces combinaisons est retirée, si ses remises sont expliquées autrement ;
- s'il n'y a qu'une combinaison et qu'elle explique tout, ce sont ses paiements qui sont montrés, et la page dit que c'est
  la seule façon d'expliquer ces remises ensemble (seulement si la lecture d'ensemble a écarté quelque chose) ;
- si toutes ne peuvent pas être expliquées, chaque remise nomme celles qui demandent les mêmes paiements.

Le but est que les remises soient couvertes, pas les paiements : des paiements pas encore remis en banque restent libres.
Une combinaison unique aux niveaux lâches reste une proposition : être la seule possible ne prouve pas qu'elle est juste.

**Mesure sur la base de dev (lecture seule).** Les 5 remises « À choisir » n'avaient aucune combinaison commune parmi les
options affichées. Lues ensemble, elles forment deux groupes en concurrence : 13/07, 15/07 et 04/08 (la remise du 04/08
n'a qu'une option, qui prend un paiement de 886 € présent dans toutes celles du 15/07), puis 05/10 et 21/12 (le même
paiement de 70 €). Une option du 15/07, qui prenait ce paiement de 70 €, est retirée. Elles ne peuvent pas être
justes toutes ensemble : la lecture d'ensemble le montre.

**Faut-il ne proposer, aux niveaux lâches, que des paiements d'un même jour ? Non (mesuré sur la copie).** Sur
`app_copy`, 10 remises ont une proposition tardive ou ancienne ; 7 mêlent plusieurs dates. Décalées de 100 montants
différents, ces remises ne trouvent un groupe exact que dans 1,9 % des cas : une somme exacte parmi les paiements restés
seuls ne vient presque jamais par hasard. Les propositions de plusieurs dates sont donc surtout de vrais paiements
saisis en retard. Les conflits viennent de ce que des remises voisines (juillet) puisent dans les mêmes paiements, pas
de coïncidences. Restreindre à un seul jour ne laisserait que 3 propositions sur 10, et retirerait 182 et 5119 que le
directeur a jugées justes. La restriction n'est pas retenue ; la lecture d'ensemble dit lesquelles se contredisent.

## Revue avant livraison (2026-12-26)

Revue du code, de la sécurité, de la comptabilité et de l'accessibilité sur le commit du rapprochement. Corrigé :

- « Virements déjà traités » n'annule plus l'écriture d'un virement entre comptes ou d'un mouvement d'emprunt (même
  garde que pour une facture), et relit la proposition dans la même transaction ;
- un écart validé sur l'historique importé (ligne archivée) ne passe aucune écriture, comme tout rapprochement de
  l'historique ;
- une remise dont la lecture d'ensemble retirerait toutes les options les garde : elle ne disparaît jamais de la page ;
- les paiements d'un même montant restent interchangeables quel que soit leur canal, une fois le canal appliqué : deux
  groupes égaux ne comptent plus pour deux choix (sur la base de dev, rien ne change) ;
- la commission est cherchée jusqu'à 4 jours après la remise, et un écart nul est refusé.

## Virements comptabilisés deux fois ou ignorés (2026-12-25)

Cas relevé : un virement de 80 € (« DON AU CENTRE ») figure sur le relevé et dans OuiRésa (facture F-2026-000945, mode
Virement). La ligne du relevé avait déjà été comptabilisée en recette (512 / 7541, par une règle ou à la main) : le
rapprochement ne regarde que les lignes **non comptabilisées**, il ne la voyait pas, et le paiement était donné
« absent de la banque ». Pire, la recette était comptée deux fois : 512 et 7541 par le relevé, 411 et 754110 puis 512
par la vente et son encaissement.

- **Détection** (`bookedTwice`, `src/lib/domain/payment-matching.ts`) : ligne du relevé comptabilisée, sans lien, et
  paiement par **virement** non rapproché de même montant, daté de moins d’un jour après à 60 jours avant, **dont le nom
  du client figure sur la ligne** (libellé ou référence). Un montant seul ne suffit pas, et les cartes et les chèques ne
  sont pas concernés. Sur la base de dev : une seule paire, celle-ci.
- **Action** (Banque > Encaissements > « Virements déjà traités, à rapprocher ») : « Annuler l’écriture du relevé et
  rapprocher ». L’écriture du relevé est contre-passée (jamais effacée), celle de la vente reste, le virement est relié
  au paiement. Rien ne se fait sans ce clic.

### Remboursements et lignes ignorées

Même défaut, autre forme : un remboursement par virement (−85,50 €, « remboursement client ») avait sa ligne de
relevé **ignorée** (après une écriture annulée) ; le paiement négatif d’OuiRésa, lui, portait déjà la sortie
d’argent. Il n’y a pas de double comptage, mais le paiement restait « absent de la banque ». La détection couvre donc
les lignes **comptabilisées ou ignorées**, **recettes ou remboursements**. Pour une ligne ignorée, le bouton se
contente de rapprocher ; pour une ligne comptabilisée, il contre-passe d’abord son écriture.

Sur la base de dev, deux paires : un virement de 80 € comptabilisé en double, un remboursement de 85,50 € ignoré.

### Ce qui n’est pas un doublon prouvé

- Deux virements de l’ANCV sont comptabilisés sans paiement rattaché (117,00 € le 2 juin, en 758 ; 1 208,96 € le
  8 septembre, en 411). Ils ne correspondent à aucun sous-ensemble des 7 chèques-vacances de 2026 encore libres
  (valeur faciale moins 2,5 %) ; ils règlent peut-être des chèques de 2025. À confirmer avec le cabinet.
- Les 7 chèques-vacances libres (1 608,50 €, d’août à octobre) attendent un virement de l’ANCV. Depuis le 2026-12-26 ils attendent au 5118 et non plus au 512 (« Passer les chèques-vacances cochés en attente »).
- Aucune ligne de remise de cartes ou de chèques n’est comptabilisée à la main : seuls les virements et ces deux
  virements de l’ANCV étaient concernés.

## Résidu des remises carte : ce que l’analyse permet de dire

- Aucun des 28 paiements libres n’a de crédit bancaire de même montant sous un autre libellé.
- Aucun n’a de ligne du relevé déjà comptabilisée à sa place (sauf le virement ci-dessus, hors carte).
- Parmi les 11 remises vides, une seule peut s’expliquer par un mode mal saisi (30 € à `NB0001` face à 30 € en
  espèces à 8 jours) ; les autres n’ont aucun paiement plausible d’un autre mode.
- Conclusion : le résidu se traite par vérification humaine (ventes hors outil, paiements non encaissés), pas par une
  règle de plus.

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

- Chiffres actuels (base de dev rejouée le 2026-12-25 avec la version finale) : 329 remises rapprochées
  automatiquement, 11 propositions dans « À choisir », 1 grappe (avril) dans « À rapprocher ensemble », 1 remise
  (924 €) dans « À un écart près », 1 remise sans rien (40 €, 18/06) et 39 paiements carte (4 695,81 €) sans remise,
  qui baisseront à mesure que les propositions seront validées. Les chiffres suivants sont ceux de la première
  correction (dates seules), gardés pour l'historique :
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
  groupes retenus avant validation. Les grappes et les écarts ne sont cherchés qu'une fois ce rapprochement fait.
- Devant une proposition, corriger d'abord l'outil de vente quand c'est lui qui se trompe (date, montant, mode,
  paiement en deux transactions saisi en un) puis réimporter : la remise se rapproche alors d'elle-même. Valider une
  grappe ou un écart seulement quand les tickets du terminal confirment, en donnant la raison.
- Un écart validé passe en 658 ou 758 : au-delà de quelques centimes, le signaler au cabinet comptable.
