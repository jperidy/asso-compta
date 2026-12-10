# Parcours cibles (proposition, à valider)

**Statut : brouillon relu une première fois (2026-12-10), à valider.** Ce document décrit ce que l'on veut faire, pas
ce que l'application fait aujourd'hui (pour cela : [journeys.md](journeys.md)). Rien n'est développé tant qu'il n'est
pas validé. Les décisions prises sont récapitulées en section 15, ce qui reste à vérifier à la source ou avec le
cabinet en section 16, et un découpage en lots de développement en section 17. Les mentions **À confirmer** et
**À vérifier** désignent un point non encore contrôlé.

Point de départ : on peut repartir de zéro, y compris en production (voir « Mise en route »).

Vocabulaire : _pièce_ (ce qui justifie), _mouvement_ (argent qui bouge, en banque ou en caisse), _rapprochement_
(lien mouvement-pièce pour un montant), _classement_ (catégorie, compte, axe d'analyse), _file_ (liste de ce qui reste
à faire).

## 1. Principes communs

Ces principes évitent de réécrire les mêmes règles dans chaque parcours.

1. **Deux familles d'objets, un seul geste.**
   - La **pièce** justifie : facture d'achat ou de vente, note de frais, avis, reçu… Elle porte le
     classement (catégorie, compte, axe d'analyse), l'échéance et un statut de règlement.
   - Le **mouvement** est de l'argent qui bouge : une ligne de banque (toujours importée, jamais saisie) ou une
     entrée ou sortie de caisse (toujours saisie).
   - Le **rapprochement** relie un mouvement à une pièce, **pour un montant**. Une pièce peut avoir plusieurs
     mouvements (espèces puis carte) ; un mouvement peut couvrir plusieurs pièces (remise de chèques, virement de
     la plateforme de réservation, paiement groupé).
2. **Tout se range en deux files d'attente symétriques** :
   - _mouvements sans pièce_ (caisse et banque) ;
   - _pièces non réglées ou partiellement réglées_.
     Le tableau de bord n'a pas d'autre liste à surveiller que ces deux files, plus les échéances proches.
3. **Le classement se fait sur la pièce, jamais sur la ligne de banque.** Il se choisit à la saisie de la pièce (ou
   se pose à l'import des ventes) ; un mouvement hérite de sa pièce. Il a trois niveaux, sur chaque ligne de pièce :
   - la **catégorie** (« Achat de matériel », « Assurance », « Stage »…) : c'est le seul choix que l'on fait ;
   - le **compte comptable** : déduit de la catégorie, jamais saisi, sauf modification avancée réservée aux
     administrateurs ;
   - l'**axe d'analyse** (facultatif, une seule valeur par ligne) : ce que la dépense ou la recette sert. Le nom
     « Axe d'analyse » est générique et son libellé s'affiche tel qu'on le règle (Réglages), car une association
     parle d'activités, de projets, de sections ou de financeurs. La liste de valeurs est gérée dans les réglages ;
     pour le CNR : stages, cours particuliers, locations, excursions, groupes, activités à l'année, plus
     « Fonctionnement de la structure » et « Vie associative ». Il permet le résultat par valeur. Pas
     d'étiquettes libres : elles se dispersent (« stage », « stages », « Stage »). Une association qui n'en a pas
     besoin le désactive.
4. **Une seule saisie par fait.** Régler une dépense en espèces depuis la dépense crée la sortie de caisse ;
   saisir une sortie de caisse en choisissant la dépense la règle. On ne ressaisit jamais le même montant à deux
   endroits.
5. **Rien ne s'écrit sans relecture quand c'est automatique.** Tout import et toute relance de rapprochement
   montrent d'abord une synthèse (« à valider », « à vérifier », « sans rapprochement ») ; les cas évidents sont
   pré-cochés, les autres non. L'écriture n'a lieu qu'à la validation.
6. **Les propositions sont classées par un score** (montant, nom, numéro de facture, dates) et expliquent leurs
   raisons ; on peut toujours choisir soi-même. Le détail du score reste celui de la section « Comment une
   opération est rapprochée » de [journeys.md](journeys.md).
7. **Corriger ne détruit rien** : un rapprochement s'annule, une facture émise s'annule par un avoir, une écriture
   se contre-passe.
8. **Un statut de règlement unique pour toutes les pièces** : _Brouillon_, _À régler_, _Réglée en partie_,
   _Réglée_, _Annulée_. S'y ajoute, pour un règlement annoncé mais pas encore retrouvé dans un mouvement :
   _Réglée, à confirmer_.

**Décidé : comptabilité d'engagement.** La pièce est comptabilisée à sa date (charge ou produit contre dette ou
créance), puis le règlement la solde. Cela remplace la décision du 2026-12-05 (dépense comptabilisée à la sortie de la
banque) et donne les statuts ci-dessus. Le cabinet doit le valider avant tout développement (voir `accounting.md`).

## 2. Pièces autres que la facture

Réponse à « toute dépense doit être justifiée par une facture, y a-t-il des exceptions ? » : oui, plusieurs cas
courants dans une association n'ont pas de facture. Je propose de les traiter comme des **types de pièce**,
avec la même fiche et les mêmes statuts.

| Cas                                         | Pièce                                                 | Remarque                                                                                                         |
| ------------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Achat à un fournisseur                      | Facture ou ticket détaillé                            | Cas général                                                                                                      |
| Frais avancés par un bénévole ou un salarié | Note de frais + justificatifs de chaque achat         | Voir parcours « Notes de frais »                                                                                 |
| Indemnités kilométriques                    | État des déplacements + barème                        | Pas de ticket                                                                                                    |
| Salaires et cotisations sociales            | Bulletin de paie, appel ou avis de l'organisme        | Aujourd'hui saisis à la sortie de banque                                                                         |
| Impôts et taxes                             | Avis                                                  |                                                                                                                  |
| Assurance                                   | Appel de cotisation ou échéancier                     |                                                                                                                  |
| Emprunt                                     | Tableau d'amortissement (capital et intérêts séparés) | Une pièce, plusieurs échéances                                                                                   |
| Frais et intérêts bancaires                 | Relevé bancaire lui-même                              | La ligne de banque est sa propre preuve                                                                          |
| Remboursement d'un adhérent ou d'un client  | Avoir ou décision écrite                              |                                                                                                                  |
| Petite dépense sans ticket                  | Attestation sur l'honneur signée                      | **Dernier recours**, signalée, plafonnée (plafond par défaut modifiable dans les réglages, valeur initiale 30 €) |
| Écart de caisse                             | Procès-verbal de comptage                             | Déjà géré (« à justifier »)                                                                                      |

Côté recettes, mêmes cas : cotisations (reçu ou carte), dons (reçu fiscal si éligible), subventions (notification
ou convention), ventes au comptoir (ticket ou facture de chaque vente, voir 6.1 bis).

**À confirmer avec le cabinet** : liste des pièces acceptables et plafond de l'attestation sur l'honneur. Source à
consigner dans `accounting.md`.

## 3. Parcours Caisse

**Qui** : le directeur est la référence de la caisse (décision du 2026-12-09), mais toute personne ayant le
droit « Caisse en lecture et saisie » peut saisir (droits par menu, voir Réglages > Utilisateurs). Aucun paiement en espèces
d'un outil externe n'entre en caisse tout seul : il est _annoncé_ sur la vente, et n'est réglé que lorsqu'une entrée
de caisse le couvre.

### Saisir une entrée

1. Caisse > Entrée : date, montant, nom du client ou du payeur, motif. **Une entrée par paiement** ; un total
   du jour pourra être envisagé plus tard si le besoin se confirme.
2. En tapant, l'application propose les pièces qui ressemblent (nom, montant, date) parmi toutes les pièces non
   soldées : factures de l'application, ventes importées, annonces de paiement en espèces. Une pièce déjà
   couverte en partie par un virement, une carte ou une autre entrée de caisse reste proposée pour son **reste à
   régler**.
3. Choisir une pièce (ou plusieurs, avec le total en direct) : l'entrée est rapprochée. Sinon : « Enregistrer sans
   pièce ».
4. Une entrée sans pièce est **non justifiée** : elle reste dans la file « Entrées sans pièce » et se rattache
   plus tard, soit depuis l'entrée (« Chercher la pièce »), soit depuis une pièce (« Rapprocher avec la caisse »).

### Saisir une sortie

- **Dépense** : choisir une pièce déjà saisie (facture, note de frais), ou en créer une sur place (fichier ou
  photo + fournisseur + montant) ; sans pièce, la sortie reste « non justifiée » dans la file.
- **Versement en banque** (dépôt) ou **retrait** : on saisit le sens et le montant. L'application cherche la
  ligne de banque correspondante (montant, date proche, libellé de dépôt ou de retrait) et la propose. Sans
  proposition (ligne pas encore importée), le mouvement est enregistré **en attente de banque** ; il se relie tout
  seul au prochain import.

### Modifier ou annuler un mouvement

- Le payeur, le motif, la pièce rattachée et l'axe d'analyse se modifient à tout moment.
- Le montant et la date se modifient **tant que le mouvement n'est pas relié à une ligne de banque** (et que
  l'exercice est ouvert). Une fois relié, ils sont figés : il faut annuler le rapprochement d'abord.
- Techniquement l'écriture n'est jamais modifiée, elle est contre-passée et refaite ; l'utilisateur ne voit
  qu'une modification, et l'historique garde la trace.
- Annuler un mouvement le retire du solde et le fait réapparaître dans l'historique comme « annulé ».

### Compter la caisse

Caisse > Compter : le solde réel est saisi, l'écart est enregistré et reste « à justifier » tant qu'il n'est pas
expliqué. Un rappel de comptage s'affiche sur le tableau de bord à la fréquence choisie (par défaut chaque mois,
réglable dans Réglages > Caisse).

### Contrôles de la caisse

Toute entrée ou sortie sans pièce est signalée (aucune exception sous le plafond de l'attestation) ; passé
**10 jours** (réglable), elle passe en alerte sur le tableau de bord. Une page unique (Caisse > Contrôles) avec quatre listes : entrées sans pièce ; sorties sans pièce ; mouvements
vers ou depuis la banque en attente de ligne de banque ; espèces annoncées par un outil externe et jamais saisies
en caisse.

**Chèques reçus** (décidé) : un chèque n'est pas de l'espèce et n'arrive en banque qu'au dépôt (souvent plusieurs
chèques sur une seule ligne). Il se saisit comme une entrée de « valeurs en main » (type chèque), qui se
rapproche ensuite d'une remise en banque.

## 4. Parcours Dépenses

1. Dépenses > Ajouter. Sur téléphone, le premier geste est **prendre la photo** du ticket ou de la facture, avec
   « Choisir un fichier » en second choix ; sur ordinateur, c'est l'inverse (**importer un fichier**, PDF ou
   image). Le même formulaire sert dans les deux cas.
2. **Brouillon** : le fichier déposé avec le strict minimum peut être enregistré en brouillon et complété plus
   tard. Un brouillon ne compte pas en comptabilité ; il apparaît dans « À compléter ».
3. Pour valider : fournisseur, date de la pièce, **échéance** (par défaut 30 jours après la date de la pièce,
   modifiable), montant total, et la **ventilation**.
4. **Ventilation** : une pièce a une ou plusieurs lignes, chacune avec son montant, son code ou sa catégorie
   (l'aide au choix actuelle reste) et son axe d'analyse (matériel et frais de port, par exemple). La somme des lignes doit
   être égale au montant total ; l'écart restant est affiché en direct et empêche de valider.
5. **Fournisseur** : choisi dans la liste, ou créé sur place sans quitter la saisie. Sa catégorie habituelle est
   retenue et proposée la fois suivante.
6. À la validation, l'application cherche les mouvements qui peuvent la régler : lignes de banque (débits) et
   sorties de caisse sans pièce, y compris en plusieurs morceaux (espèces + carte). Une proposition se valide ou
   se refuse. Sans proposition, la pièce est « À régler ».
7. « Indiquer un paiement » (sur la pièce, page dédiée) : date, montant, **mode** (espèces, carte, chèque,
   virement, prélèvement, autre). Espèces crée la sortie de caisse (un seul geste). Les autres modes créent un
   règlement annoncé, _Réglée, à confirmer_, qui se relie au premier import de banque qui le contient.
8. Retrouver : « À compléter » (brouillons), « À régler », « Échéance dans 10 jours », « En retard », « Réglée à
   confirmer » (annoncée, sans mouvement), par fournisseur, par période, par axe d'analyse.

Règles : une dépense peut être réglée par plusieurs moyens ; son classement se choisit ici et nulle part
ailleurs ; un avoir fournisseur est une pièce négative qui se rapproche d'une facture ou d'un remboursement.

## 5. Notes de frais (parcours ajouté)

Le parcours vaut pour les bénévoles comme pour les salariés qui avancent des frais.

1. **Qui saisit** : toute personne ayant le droit de saisie sur les dépenses (directeur, trésorier…), à partir des
   tickets remis. En plus, un profil **Bénévole** optionnel, limité à ses propres notes (saisie et suivi, rien
   d'autre) ; il n'est pas utilisé au CNR mais l'application le propose aux autres associations, et il est
   désactivé par défaut.
2. Dépenses > Note de frais > Ajouter : la personne concernée (un contact), puis une ligne par achat avec sa
   photo ou son fichier, son montant, sa catégorie et son axe d'analyse. La ventilation fonctionne comme pour une
   dépense.
3. **Indemnités kilométriques** (module facultatif, désactivé par défaut) : une ligne « kilomètres » avec la date, le
   trajet, la distance et le **barème**. Le barème est saisi par l'association dans les réglages, l'application
   n'en fournit pas de valeur (à vérifier à la source officielle avant de s'en servir) ; le montant se calcule
   à partir de la distance.
4. **Statuts** : _Brouillon_ > _Soumise_ > _Approuvée_ > _Remboursée_ (ou _Refusée_). La même personne peut saisir
   et approuver (le directeur saisit pour les autres et valide) ; une note approuvée ne se modifie plus (on la
   refuse pour la reprendre).
5. L'approbation crée la pièce et la dette envers la personne (compte 467 aujourd'hui, à valider par le cabinet).
6. **Remboursement** : virement (ligne de banque) ou espèces (sortie de caisse), rapproché comme une dépense ;
   un seul remboursement peut couvrir plusieurs notes de la même personne.
7. **Abandon de frais** : « Abandonner le remboursement » depuis la note approuvée. Elle devient un don de la
   personne, qui solde la dette et crée la recette correspondante, avec reçu fiscal si les conditions sont remplies
   (le cas n'existe pas aujourd'hui au CNR, mais il est prévu ; **à confirmer** avec le cabinet : conditions et
   modèle de reçu).

## 6. Parcours Recettes

### 6.1 Ventes (devis, factures, outils externes)

1. Les factures viennent de trois sources, toutes des pièces de vente avec le même statut : factures émises par
   l'application, ventes importées d'OuiRésa, ventes importées d'un autre outil au format standard.
2. **Une seule chaîne dans l'application : Devis > Facture > Règlement.** Pas de facture créée avec son règlement
   en un geste, pour ne pas mélanger avec les ventes venues d'un outil externe ni risquer une double saisie.
   Le règlement se rattache toujours à une facture existante.
3. **Échéance** : 30 jours après la date de facture par défaut, modifiable à la saisie. Pas de relance par
   e-mail pour le moment : le suivi se fait sur le tableau de bord (voir [notifications.md](notifications.md)).
4. **Acompte** : un règlement partiel posé sur le devis, repris sur la facture quand elle est créée (reste à
   régler = total - acompte). Comptabilisé comme une avance reçue tant que la facture n'existe pas
   (**à valider** avec le cabinet).
5. Classement des ventes : catégorie, compte et axe d'analyse posés **sans saisie** : d'après le produit pour les
   factures de l'application, d'après la correspondance des codes pour un import (retenue d'un import à
   l'autre).
6. **Surcharge locale d'une vente importée** : une vente venue d'un outil externe ne se modifie pas, mais son
   classement (catégorie, compte, axe d'analyse) peut être **surchargé ici**, par ligne (« Corriger le
   classement ») ou pour tous les produits portant le même code (correspondance). La surcharge est enregistrée
   à part, repérée par la mention « Modifié ici » avec la valeur d'origine visible, et **elle reste après un
   nouvel import**. « Retirer la surcharge » revient à la valeur de l'outil. Les montants, dates et lignes se
   corrigent à la source puis se réimportent.
7. Les règlements sont cherchés dans les lignes de banque (crédits) et les entrées de caisse sans pièce, avec
   paiements partiels et en lot.
8. **Commission de plateforme** : la vente reste au montant brut. Un virement de la plateforme couvre le brut
   moins la commission ; au rapprochement, l'écart est proposé comme une dépense « frais de plateforme »
   (compte 627, à valider) payée par la banque, montant et libellé préremplis, à accepter ou à corriger. Les frais
   sont ainsi pris directement sur le compte, sans retoucher les ventes.
9. Retrouver : « Non réglées », « Partiellement réglées », « Réglées sans mouvement retrouvé » (annoncées
   par l'outil externe, jamais vues en banque ni en caisse).

### 6.1 bis Ventes au comptoir : module « Caisse enregistreuse » (buvette, glaces, boissons)

Prévu pour l'an prochain, module facultatif. Un récapitulatif quotidien ne suffit pas : chaque vente a sa
facture (ou son ticket numéroté). C'est l'unique exception à la chaîne devis > facture > règlement, parce que
c'est une source de ventes à part entière (comme OuiRésa), avec sa propre série de numéros.

1. Ventes > Comptoir : l'écran montre les produits du comptoir (boutons avec nom et prix, catalogue existant
   des produits). Un appui ajoute un article, on corrige les quantités.
2. **Encaisser** : on choisit le mode (espèces, carte, chèque, autre). La facture est créée, numérotée et
   réglée en un geste. Pas de client à saisir (« Client de passage ») ; on le renseigne si la personne le
   demande.
3. **Espèces** : l'entrée de caisse est créée en même temps, rattachée à la facture, sans double saisie.
   **Carte** : le règlement attend sa remise de carte en banque (voir parcours Banque). **Chèque** : valeurs en
   main.
4. Ticket ou facture à l'écran, par impression ou envoi si le client le veut.
5. Une erreur s'annule par une annulation numérotée (avoir), jamais par suppression.
6. **Fin de journée** : « Clôturer la journée » affiche les totaux par mode de paiement, le montant d'espèces
   attendu et propose de compter la caisse ; l'écart éventuel suit le parcours de comptage.
7. **Rattrapage** : si le matériel n'était pas disponible, le même écran permet de saisir les ventes
   après coup, en changeant la date, pour les créer d'un seul coup en fin de journée.
8. Le classement (catégorie, compte, axe d'analyse) vient du produit. Les formulaires fonctionnent sans
   JavaScript (liste de produits avec quantités), les boutons rapides sont une amélioration.

**À confirmer avec le cabinet** : numérotation et conservation des tickets. **À se renseigner plus tard** : la
réglementation sur les logiciels de caisse, et si elle concerne une association non assujettie à la TVA (à
vérifier à la source officielle avant de conclure).

### 6.2 Subventions et conventions

Je propose que la convention (module existant) soit la **pièce** d'une subvention.

1. Conventions > Nouvelle : organisme, montant attribué, nature (fonctionnement ou investissement), dates,
   échéancier des versements (facultatif), compte rendu à remettre (facultatif), documents (arrêté, convention signée).
2. **Le suivi passe par la banque, sans échéancier obligatoire.** On saisit la convention avec son montant
   attribué. Les crédits bancaires qui la concernent se **rattachent** à elle (l'application propose ceux du
   bon financeur, de la bonne période et du bon ordre de grandeur). Un échéancier de versements prévus reste
   possible mais facultatif, pour les alertes.
3. **Statut** : _Notifiée_ (rien reçu), _Partiellement reçue_, _Soldée_. Elle n'est pas soldée tant que le total
   reçu ne couvre pas le montant attribué. À tout moment, **« Solder la convention »** la clôture en retenant
   ce qui a été reçu : si c'est moins que le montant attribué, la part non versée est retirée du produit et de la
   créance, avec une date et un motif facultatif (écriture de correction, à valider avec le cabinet).
4. Suivi : attribué / reçu / reste à recevoir, et alertes sur la fin de la convention et le compte rendu.
   Le **compte rendu** est un simple bouton « Compte rendu remis » avec sa date ; y joindre un document est
   facultatif. Une case facultative « Le solde dépend du compte rendu » signale que le reste à recevoir n'est
   pas encore certain (information et alerte seulement).
5. Le **financeur** est désigné directement par la convention : le tableau « Qui nous subventionne ? » du budget se
   remplit à partir des conventions, et la reconnaissance par mots du libellé de banque disparaît.
6. Une subvention d'investissement se classe en capitaux propres et se rapporte au résultat au rythme de
   l'amortissement des biens qu'elle finance (cabinet). Elle se **lie à un ou plusieurs biens** de l'inventaire,
   avec la part qu'elle en finance pour chacun (montant ou pourcentage) : elle peut ne couvrir qu'une partie
   d'un achat, et un même achat peut recevoir plusieurs subventions. Le reste du prix est financé autrement
   (fonds propres, emprunt).
7. **Convention versée par l'association** (sens inverse) : même schéma, avec une dette au lieu d'une créance.
8. **Convention sans argent** (mise à disposition de locaux, de matériel, de personnel, mécénat de
   compétences) : elle se suit avec ses documents et **se valorise** en contributions volontaires en
   nature, avec une valeur annuelle et sa méthode d'évaluation (loyer de marché, tarif…), affichée en bas du
   compte de résultat et jamais mélangée à l'argent réel. Comptes concernés : classes 86 et 87 (**à vérifier**
   dans le recueil ANC et avec le cabinet).
9. **Pièces à l'appui** : le document signé, les avenants, les courriers, et, pour un mécénat ou un don, le
   **reçu fiscal** (modèle officiel Cerfa, **à vérifier** à la source) : fichier enregistré sur la fiche et
   numéro conservé ; à terme, génération par l'application (voir 6.3).

**Décidé : à la notification, pas à l'encaissement.** En comptabilité d'engagement, constater la subvention à
l'encaissement serait incohérent avec le reste. D'après les sources secondaires consultées, le produit
(compte 74) est constaté pour son montant total à la notification ou à la signature de la convention, contre une
créance (441) ; l'encaissement solde ensuite la créance. **À confirmer** : lire le texte de l'ANC 2018-06
(recueil non lucratif 2026) et le faire valider par le cabinet, puis consigner la source dans `accounting.md`.
Les conditions fixées par le financeur (utilisation, remboursement) peuvent imposer un traitement particulier
(fonds dédiés), à voir avec le cabinet.

### 6.3 Dons et cotisations (parcours ajouté)

- **Cotisation** : adhérent (contact), période, montant, mode ; pièce = reçu ou carte émis par l'application.
- **Don** : donateur, montant, mode ; pièce = reçu fiscal si éligible (modèle officiel à vérifier).
- Règlement par espèces, chèque ou virement : mêmes rapprochements que les ventes.
- **Reçu fiscal** : pour un don (ou un mécénat) qui ouvre droit à la réduction d'impôt, on enregistre le
  reçu (fichier et numéro) sur la fiche du don ; une liste « Dons sans reçu » montre ceux à émettre. Dans un
  second temps, l'application produit le reçu au modèle officiel, numéroté sans trou, qui ne se modifie pas
  (annulé puis réémis). **À vérifier** : conditions, mentions obligatoires, modèle en vigueur.
- Le don peut être en nature (matériel donné) : la valeur est estimée, et le matériel entre dans l'inventaire.
- Pas de plateforme de collecte pour le moment. Si cela change, ce sera un connecteur d'import sur le modèle
  d'OuiRésa.

## 7. Parcours Suivi de la banque

0. **Plusieurs comptes** : l'application gère autant de comptes que l'association en a (courant, livrets…).
   Réglages > Comptes bancaires : nom, type (courant ou épargne), banque, IBAN, solde d'ouverture. Chaque
   compte a son relevé, son solde, sa date de dernier import. Un export de banque qui contient plusieurs
   comptes est réparti entre eux à l'import (le compte se reconnaît par son numéro, sinon on le choisit une fois
   et c'est retenu).
1. Importer un relevé (voir « Imports »). Une alerte signale, **par compte**, un **trou** entre deux imports : la
   banque ne donne que 90 jours d'OFX ; l'alerte part quand le dernier relevé date de plus de **60 jours**
   (réglable). La date du dernier import est visible en haut de la page.
2. Banque > Opérations : filtres « Sans rapprochement » (par défaut), « Rapprochées », par année, par
   montant, par libellé.
3. **Relancer les rapprochements** à la demande : même synthèse que l'import, sur les lignes non rapprochées
   uniquement, pour tenir compte des pièces saisies depuis.
4. Pour une ligne sans proposition : chercher une pièce, créer la pièce à partir de la ligne (préremplie), la
   déclarer « virement caisse-banque », ou la classer comme ligne sans pièce (ci-dessous).
5. Annuler un rapprochement depuis la ligne ou depuis la pièce.

### Virements entre comptes de l'association

Un virement du compte courant vers un livret apparaît deux fois : un débit d'un côté, un crédit de l'autre. Les
deux lignes se **rapprochent entre elles** (même montant, même jour ou à un ou deux jours près, comptes
différents) sans aucune pièce, de la même façon que les versements entre caisse et banque. La synthèse d'import
les propose, cochées d'avance. Si la deuxième ligne n'est pas encore importée, la première attend.
Les intérêts d'un livret sont des lignes sans pièce (modèle récurrent, produit financier).

### Paiements groupés par la banque

Une ligne de banque peut regrouper plusieurs opérations. Vérifié sur l'historique : le relevé contient des
lignes « REMISE CB … - NB0003/… » où le nombre après « NB » est très probablement le nombre de paiements par
carte regroupés (à confirmer avec la banque). L'application doit donc accepter plusieurs pièces ou paiements
pour une ligne, avec le total en direct, et proposer un regroupement quand la somme de paiements d'une même
période égale la ligne. Même chose pour les virements d'une plateforme de paiement et pour un chèque
déposé en remise. Pour une carte de l'association à **débit différé**, les achats du mois sont prélevés en un
seul débit : le détail des achats se rapproche de cette ligne (**à demander** : la carte du CNR est-elle à débit
différé ou immédiat ? Probablement immédiat ; l'application doit de toute façon gérer les deux).

### Lignes sans pièce (emprunt, intérêts, assurance, frais, prélèvements récurrents)

Certaines lignes n'ont pas de pièce à saisir. Décidé : un **modèle de ligne récurrente**, distinct des règles
actuelles :

- créé à la main depuis une ligne (« Cette ligne revient chaque mois ») : mot du libellé, catégorie
  (donc compte), axe d'analyse, type de pièce justificative (relevé, tableau d'emprunt, appel de cotisation) ;
- à chaque import, les lignes qui le reconnaissent sont proposées dans la synthèse, jamais écrites sans
  relecture ;
- **un modèle ne touche jamais une ligne qui a déjà une pièce ou qui peut en avoir une** : le rapprochement
  avec une pièce passe toujours en premier, et le classement de la pièce l'emporte. Un modèle ne s'applique
  qu'aux lignes restées sans proposition, et jamais à une ligne déjà rapprochée ;
- les emprunts passent par leur propre parcours (ci-dessous), pas par des modèles.

### Emprunts (module facultatif, parcours ajouté)

Plusieurs emprunts peuvent coexister. Parcours : Emprunts > Nouvel emprunt.

1. **Déclarer** l'emprunt : organisme, capital emprunté, date de déblocage, durée, périodicité, taux, assurance.
   Le déblocage est une entrée d'argent qui crée la dette ; il se rapproche d'un crédit bancaire.
2. **Échéancier** : on l'**importe** (fichier du tableau de la banque, avec la même aide au format que l'import CSV de banque décrite en 8.1,
   reportée avec lui) ou on le
   **saisit** ligne à ligne ; chaque ligne porte la date, le capital, les intérêts et l'assurance. En aide,
   l'application peut calculer un échéancier à échéances constantes, présenté comme une estimation ; **celui de la
   banque fait foi**.
3. Chaque échéance est une pièce prévue à sa date (engagement) : capital (diminue la dette), intérêts et
   assurance (charges).
4. Le prélèvement bancaire se **rapproche de l'échéance** (montant, date, libellé de l'organisme) ; un écart de
   quelques centimes est signalé. Une échéance sans prélèvement est en retard ; un prélèvement sans échéance
   tombe dans « sans rapprochement ».
5. Suivi : capital restant dû, intérêts de l'exercice (pour le cabinet), prochaine échéance. Un remboursement
   anticipé se saisit à part et recalcule le reste de l'échéancier (à revoir).

**Pourquoi garder ce minimum.** Les règles de classement disparaissent pour les dépenses et recettes : le classement
se fait sur la pièce, et la mémoire du fournisseur (sa catégorie habituelle) les remplace. Mais sans mécanisme,
chaque frais bancaire et chaque intérêt de livret se classerait à la main tous les mois. Le modèle ci-dessus garde le
minimum utile, limité aux lignes sans pièce.

## 8. Parcours Imports

Un même déroulé pour tous les imports :

> Déposer les fichiers > **Analyser** (rien n'est écrit) > lire la synthèse > corriger > **Valider l'import**

La synthèse contient trois tableaux :

1. **Rapprochements proposés** : ligne ↔ pièce ou mouvement, score, raisons ; décocher, changer la pièce ou
   supprimer le lien avant de valider. Les cas évidents sont cochés d'avance.
2. **À vérifier** : propositions incertaines (écart de quelques centimes, paiement groupé, plusieurs candidats),
   non cochées.
3. **Sans rapprochement** : lignes nouvelles sans proposition, avec la possibilité de chercher ou de créer la
   pièce **sur place**, avant la validation. On peut aussi les laisser pour plus tard (elles tombent dans la file).

Réimporter les mêmes fichiers ne crée aucun doublon ; des relevés qui se chevauchent non plus.

### 8.1 Relevé de banque

Rapprochement automatique avec, dans cet ordre : virements entre comptes, mouvements de caisse « en attente de
banque », dépenses, recettes, échéances d'emprunt, conventions, modèles de lignes récurrentes.

**Formats** : OFX pour le moment. **L'import CSV de banque est reporté** (décision : pas maintenant) ; la
description ci-dessous est conservée pour plus tard. Un CSV varie d'une banque à l'autre (séparateur, encodage, colonnes, format des
dates et des montants, débit et crédit en deux colonnes ou une seule). L'application s'adapte au lieu d'imposer
un format :

1. Après le dépôt, elle **devine** séparateur, encodage et colonnes (date, libellé, montant ou débit et crédit,
   solde éventuel) et montre un **aperçu des dix premières lignes** tel qu'elle les comprend.
2. L'utilisateur corrige au besoin : « Cette colonne est la date », « le montant est en deux colonnes »,
   « les dates sont écrites jj/mm/aaaa ».
3. « Enregistrer ce format pour cette banque » : il est retenu pour les imports suivants du compte. Des modèles
   pour les banques courantes pourront s'ajouter ; BPGO fait partie des premiers à vérifier.
4. **Doublons** : une ligne déjà importée n'est jamais recréée, qu'elle vienne d'un OFX ou d'un CSV, et même si
   les périodes se chevauchent. Une ligne se reconnaît par son identifiant bancaire quand le fichier en a un
   (OFX), sinon par compte, date, montant et libellé normalisé ; deux lignes vraiment identiques le même jour
   (deux cafés à 2,50 €) sont comptées par leur nombre et non fusionnées. Le solde du fichier, quand il existe,
   sert de contrôle : si le total des lignes ne mène pas au solde annoncé, l'import l'indique avant de valider.
5. La synthèse affiche le nombre de lignes **nouvelles**, **déjà connues** (ignorées) et **douteuses** à
   vérifier.

**Seuil de pré-cochage** : réglable (Réglages > Banque) ; les rapprochements au-dessus du seuil sont cochés
d'avance dans la synthèse, les autres non.

### 8.2 OuiRésa

- Rapprochement automatique avec les recettes déjà saisies et les entrées de caisse sans pièce.
- Un paiement en espèces annoncé ne crée **aucun mouvement de caisse** : la vente reste « À régler » tant
  qu'aucune entrée de caisse ne la couvre (la caisse du directeur est la référence).
- Catégorie, compte et axe d'analyse sont posés **à l'import, que le rapprochement soit fait ou non**.
- Même synthèse en trois tableaux.
- Le déclenchement est manuel (dépôt des fichiers). OuiRésa n'a pas d'API pour le moment : si elle existe un
  jour, une récupération automatique pourra s'ajouter, mais cela dépend de leur côté.

## 9. Parcours Tableau de bord

Le tableau de bord est la liste de ce qu'il reste à faire, par domaine. Il ne montre que les domaines auxquels
la personne a accès. Chaque entrée du **menu** affiche aussi un **compteur** de ce qui l'attend (« Banque 12 »).

**Traiter une liste d'un trait** : ouvrir une liste (ou un élément) lance un _mode traitement_. On ouvre le
premier élément, on fait l'action (rapprocher, ajouter une pièce, indiquer un paiement…), et l'application
ouvre **directement le suivant** de la même liste, sans repasser par le tableau de bord. Un bandeau indique
« 3 sur 12 » avec « Passer » (laisse l'élément pour plus tard), « Précédent » et « Terminer » (retour à la
liste). Quand la liste est vide, on revient au tableau de bord avec un message. Un élément traité par ailleurs
disparaît de la file ; un élément ajouté pendant le traitement s'ajoute en fin de file. Le mode s'appuie sur
l'adresse (liste et filtre en paramètres), il marche donc sans JavaScript et se reprend en cas de coupure.
Il vaut pour toutes les listes (caisse, dépenses, recettes, banque).

| Domaine  | Listes                                                                                                                              |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Caisse   | Entrées sans pièce · Sorties sans pièce · Mouvements caisse-banque sans ligne de banque · Espèces annoncées jamais saisies          |
| Dépenses | Pièces non réglées · Échéance dans 10 jours · En retard · Règlements annoncés sans mouvement                                        |
| Recettes | Non réglées ou partiellement réglées · Réglées annoncées sans mouvement · Versements de convention attendus                         |
| Banque   | Lignes sans rapprochement, par compte · Trou entre deux imports · Dernier import trop ancien · Échéances d'emprunt sans prélèvement |

« Recettes sans enregistrement en caisse ou en banque » est le même ensemble que « Réglées annoncées sans
mouvement », il n'est donc pas listé deux fois.

## 10. Parcours Budget

Même données, deux lectures ; on ne choisit pas l'une contre l'autre :

- **Budget (résultat)** : d'après les pièces, à leur date. Vue par défaut. Montre en haut le **réalisé, le prévu et
  l'écart** par poste (et par valeur de l'axe d'analyse), et le résultat de l'exercice.
- **Trésorerie** : d'après les mouvements (banque et caisse). Donne le solde, la courbe et l'estimation de fin
  d'année.

### Estimation de fin d'année : deux méthodes au choix, ou les deux

Un sélecteur « Reste de l'année estimé d'après » :

1. **Moyenne des années précédentes** (méthode actuelle, par défaut) : les trois dernières années lissées, ou
   l'année passée seule.
2. **Connu + tendance** : ce qui est déjà certain (pièces non réglées, échéances d'emprunt, conventions à
   recevoir, maintenances et achats planifiés, dotations) complété, pour le reste, par la tendance de la
   première méthode.
3. **Comparer** : les deux courbes et les deux totaux côte à côte, avec l'écart par poste, pour juger laquelle
   est la plus réaliste.

Le choix est retenu par utilisateur et s'applique à tous les graphiques et tableaux de la page.

### Préparer le budget prévisionnel : module « Hypothèses »

Le budget ne se charge plus depuis un tableur : il se **construit dans l'application** à partir d'hypothèses
visibles et modifiables. Parcours : Budget > Nouveau budget.

1. **Choisir l'exercice et le point de départ** : l'année précédente réalisée, un budget précédent, ou vide.
   Les totaux de départ de 2020-2025 viennent de l'import unique du fichier de compte de résultat (étape de
   mise en route), qui n'est ensuite plus nécessaire.
2. **Hypothèses générales** (une page) : des **variables nommées** avec une valeur et une explication, par
   exemple « Nombre de stagiaires », « Prix moyen d'un stage », « Hausse des tarifs : 3 % », « Inflation des
   charges : 2 % », « Nombre de saisons ». Elles servent ensuite dans les postes ; changer une variable met
   tout à jour.
3. **Hypothèses par poste** (par catégorie, avec son axe d'analyse si utile). Chaque poste choisit une façon
   de calculer parmi :
   - un montant fixe, annuel ou mensuel ;
   - une **quantité × un prix** (stages vendus × tarif ; heures × coût horaire) ;
   - **l'an passé** modifié d'un pourcentage ;
   - un pourcentage d'un autre poste (achats de boissons = x % des ventes de boissons) ;
   - des **montants datés** (un achat prévu en mars) ;
   - **repris d'un autre module** : échéances d'emprunt, subventions des conventions (attendues ou notifiées),
     dotations aux amortissements, maintenances planifiées, cotisations connues.
4. **Répartition dans l'année** : copier la saisonnalité de l'an passé (utile pour les activités d'été),
   répartir également, ou saisir mois par mois. C'est elle qui donne le budget mensuel et la trésorerie prévue.
5. **Investissements prévus** (plan d'investissement existant) : achat, date, financement (subvention, emprunt,
   fonds propres), effet sur les dotations.
6. **Relire** : résultat prévisionnel par poste et par mois, trésorerie prévisionnelle (délais de règlement et
   emprunts compris), avec des alertes (résultat négatif, trésorerie négative un mois donné, poste sans
   hypothèse, valeur très différente de l'an passé).
7. **Valider** : le budget est figé sous un nom. On note simplement **la date et l'instance qui l'a validé** (texte
   libre : « conseil d'administration », « bureau », « assemblée générale »…), avec en option le procès-verbal en
   pièce jointe. Aucun circuit d'approbation imposé. Pour le modifier en cours d'année,
   on crée une **révision** ; les versions restent consultables et comparables.
8. **Suivre** : le tableau « Réalisé / Prévu / Écart » se lit sur la version choisie, à n'importe quelle date, avec
   l'estimation de fin d'année.
9. **Imprimer ou exporter** : synthèse d'une page pour le conseil d'administration ou l'assemblée générale, avec
   les hypothèses principales écrites en clair.

**Salaires** : un simple montant par mois (ou par période) pour commencer ; un calcul détaillé (effectif, brut,
taux de charges) pourra s'ajouter si le besoin apparaît.

**Scénarios** (prudent, central, optimiste) : écartés de la première version, les variables permettent déjà de
comparer en dupliquant un budget.

## 11. Mise en route et reprise (parcours ajouté)

**Décisions** : le nouveau modèle démarre **le 1er janvier 2026** (exercice en cours, pas encore clos) ; la base est
remise à zéro de la comptabilité, avec l'historique d'avant 2026 gardé en lecture seule (Archives) ; l'application
tient les comptes de l'association (Paheko n'était qu'un test) (plus de tableur de budget : voir 10).

### Parcours

1. Réglages > Installation : association, exercice (1er janvier 2026), utilisateurs.
2. **Soldes d'ouverture au 31/12/2025** : chaque compte bancaire, la caisse, et, si le cabinet les fournit, les
   soldes de créances et de dettes (clients, fournisseurs, emprunts), les immobilisations et les
   amortissements déjà pratiqués (balance de clôture 2025). **À obtenir** : la balance ou le bilan 2025 (le diaporama « Comptes CNR » du bureau, mars 2026, ne contient que le compte de résultat 2020-2025 et un tableau de flux de trésorerie ; il donne les disponibilités au 31/12/2025, 90 446,47 €, qui servent de contrôle pour les soldes de banque et de caisse, mais pas les créances, dettes, immobilisations ni capitaux propres).
3. Plan comptable, catégories, axe d'analyse, correspondance des codes OuiRésa, produits, bateaux et matériel.
4. **Rejouer 2026** dans le nouveau modèle, mois par mois : relevés de banque (les mois anciens passent par l'outil
   de reprise de tableur existant, une seule fois ; l'OFX ne couvre que 90 jours), ventes OuiRésa, caisse, dépenses.
   Les rapprochements se font au fur et à mesure.
5. **Pièces ouvertes au 31/12/2025** : on n'a pas besoin de les connaître d'avance. Un paiement de début 2026 qui
   solde une pièce de 2025 reste « sans pièce » dans la banque ; on crée alors la pièce depuis la ligne (préremplie,
   datée de 2025, marquée « reprise ») et on la rapproche. Les totaux se comparent ensuite aux soldes de
   créances et de dettes de la balance 2025.
6. Fin de chaque mois traité : **verrouiller la période** (voir ci-dessous).
7. Revue : toutes les files du tableau de bord vides jusqu'à la date de verrouillage.

### Verrouiller une période (figer le passé, continuer la suite)

« Verrouiller jusqu'au … » (administrateur) fige tout ce qui précède une date : plus de création, de
modification, d'annulation ni de rapprochement sur cette période. Les mois suivants restent ouverts, on peut
continuer à observer la banque et OuiRésa et à classer. Un déverrouillage reste possible pour un administrateur,
avec motif, tracé. Ce verrou sert aussi en régime normal (un mois contrôlé se verrouille) et prépare la
clôture. Une ligne de banque ou une vente d'une période verrouillée importée tard est refusée avec un message
clair (on déverrouille, ou on la saisit à la date ouverte la plus proche, au choix de l'administrateur).

### Historique et comparaisons

**Décidé : l'historique opération par opération est conservé, en lecture seule, dans un espace « Archives ».**
Il sert aux recherches futures, pas à la comptabilité.

- **Contenu** : les dépenses, lignes de banque et mouvements de caisse des années avant 2026 (2021 à 2025 dans la base
  actuelle), repris une fois comme **simples enregistrements** (date, libellé, montant, compte, fournisseur ou
  client, catégorie d'origine, pièce jointe si elle existe) et non comme écritures.
- **Usage** : Archives > rechercher par mot, montant, date, fournisseur, année ; ouvrir un enregistrement ; exporter
  le résultat en CSV. Aucune modification, aucun rapprochement, aucun solde, aucun effet sur les totaux ni sur le
  budget.
- **Frontière** : tout ce qui est daté de 2026 ou après est dans le nouveau modèle ; 2026 est rejoué (étape 4).
- **Technique** : une table d'archives à part, remplie à la reprise depuis la base actuelle avant remise à zéro ;
  elle est incluse dans les sauvegardes. À prévoir : choisir quoi garder des pièces jointes (taille).

Les comparaisons avec les années précédentes (budget, « Pour 100 € gagnés… ») viennent des **totaux par poste** du
fichier de compte de résultat 2020-2025 (`Bilan et CR CN Roscoff 2025 12 vv.xlsx`, copié dans
`_data_banque/reprise/`, ignoré par git) : un tableau d'années et de postes. Ce fichier ne contient **que le
compte de résultat** : pas de bilan, donc pas de soldes d'ouverture (voir l'étape 2).

### Inventaire : ce qui change

L'inventaire (fiches, journal, valeurs, flottes, objets composés) **est conservé** mais doit s'adapter :

- **Lien avec les achats** : une fiche est liée à une **ligne** de pièce d'achat (catégorie « immobilisation »)
  et non à une dépense entière, puisqu'une pièce se ventile. Depuis la ligne : « Créer la fiche » ou « Rattacher à
  une fiche ».
- **Liens perdus par la remise à zéro** : les dépenses supprimées emportent leurs rattachements. Les valeurs et
  le journal des fiches restent. Les fiches sans pièce se rattachent ensuite aux nouvelles pièces (recherche
  de facture ancienne, ou colonne « Dépense » de l'import d'inventaire).
- **Subvention d'investissement** : nouveau lien d'une convention vers un ou plusieurs biens, avec la part
  financée (voir 6.2). La reprise au résultat suit l'amortissement.
- **Immobilisations d'ouverture** : le coût et les amortissements déjà pratiqués au 31/12/2025 se reprennent
  depuis les valeurs de l'inventaire et la balance 2025. **Dotations** : écrites par l'application, relues puis
  passées (voir 11 bis), alors qu'elles sont aujourd'hui indicatives.
- **Alertes d'échéance** (contrôles, péremptions) : inchangées.

### Déploiement

Remise à zéro et répétition **en local**, puis **restauration de la sauvegarde sur la production** (Réglages >
Sauvegardes > Restaurer, en choisissant de garder ou non les comptes actuels). Avant : sauvegarde de la production ;
vérifier que la sauvegarde se restaure dans le type de base de la production (SQLite ou MariaDB) ; garder
la possibilité de revenir à l'état précédent.

## 11 bis. Parcours Inventaire, maintenance et immobilisations

Le module existe déjà (fiches, journal, valeurs, flottes, objets composés). On y ajoute ce qui suit.

### Planifier des maintenances

1. Sur une fiche (ou une catégorie, ou une flotte) : « Planifier une maintenance » : intitulé (révision du moteur,
   contrôle du gréement, péremption des fusées, vérification des extincteurs…), **périodicité** (tous les N
   jours, mois ou ans) ou date unique, **prochaine échéance**, responsable, délai d'alerte, coût estimé,
   documents utiles (notice, contrat).
2. **Modèles par catégorie ou flotte** : une maintenance définie sur une catégorie s'applique à toutes ses
   fiches (« tous les zodiacs : contrôle annuel »), avec une échéance propre à chaque fiche ; modifier le
   modèle propose de propager le changement.
3. **Alerte** : à l'approche de l'échéance (**60 jours par défaut, réglable par maintenance**) la tâche passe
   dans « Bientôt », puis « En retard » ; compteur dans le menu et ligne du tableau de bord (« Inventaire »).
4. **Vue calendrier** : Inventaire > Maintenances à venir, par mois, filtrée par flotte ou par responsable.
5. **Faire la maintenance** : « Marquer comme faite » ouvre une page : date, qui, coût, observations, pièce
   justificative (ligne d'une pièce de dépense, ou nouvelle pièce). Cela écrit au **journal** de la fiche et
   **replanifie** la suivante automatiquement (à partir de la date réalisée ou de la date prévue, au choix
   par maintenance).
6. Le coût estimé des maintenances de l'année alimente le budget (achats et entretien prévus).
7. Un matériel **hors service** ou **sorti** n'a plus d'échéance.

**Compteurs** (heures moteur, nombre de sorties) pour déclencher une maintenance (« toutes les 100 heures ») : écartés
dans un premier temps ; les échéances sont par date.

### Immobilisations

1. **Acquisition** : sur la ligne d'une pièce d'achat dont la catégorie est une immobilisation, « Créer la fiche »
   ou « Rattacher à une fiche » (un lot peut donner plusieurs fiches ou une seule). La fiche reçoit la valeur
   d'origine, la date de mise en service, la durée et le mode d'amortissement (linéaire).
2. **Plan d'amortissement** : calculé par la fiche, consultable par exercice.
3. **Dotations** (proposé) : l'application **écrit** les dotations de fin d'exercice, mais n'agit pas seule.
   Exports > Dotations de l'exercice affiche les dotations calculées, on les relit (durées, biens sortis ou
   non mis en service), puis un administrateur les **passe en écriture** en un clic. Raison : le compte de
   résultat suivi par le cabinet contient des dotations aux amortissements ; sans elles, le résultat de
   l'application ne se compare pas aux années précédentes ni à celui du cabinet. Les durées et le mode sont
   à valider avec lui ; il garde la possibilité de les ajuster.
4. **Sortie d'un bien** : vente, don, mise au rebut, vol : « Sortir le bien » demande la date et le motif ;
   une vente se relie à une recette (pièce de vente) ; la plus ou moins-value se calcule.
5. **Subvention d'investissement** : liée au(x) bien(s) financé(s) (voir 6.2) ; sa reprise suit l'amortissement.
6. **Ouverture** (mise en route) : valeur d'origine et amortissements cumulés au 31/12/2025, saisis ou repris de
   la balance 2025, par fiche.

## 12. Clôture et cabinet (parcours ajouté)

Deux niveaux, qui ne se confondent pas :

- le **verrou de période** (section 11) : réversible par un administrateur, avec motif tracé ; on l'utilise mois par
  mois au fil du contrôle ;
- la **clôture de l'exercice** : **irréversible**. Les écritures de l'exercice deviennent intangibles.

### Parcours

1. **Prérequis** : tous les mois sont verrouillés jusqu'au 31 décembre.
2. **Liste de contrôle** (Comptabilité > Clôture) : aucune pièce en brouillon ; aucun mouvement sans pièce
   ni pièce sans règlement inexpliqués ; banque rapprochée jusqu'au dernier jour, avec un solde de fin égal à celui du
   dernier relevé de **chaque compte** ; caisse comptée le dernier jour ; notes de frais approuvées ou refusées ;
   conventions à jour ; inventaire à jour ; régularisations passées. Chaque point restant renvoie à sa fiche
   (mode traitement).
3. **Régularisations proposées** (voir ci-dessous), relues puis passées.
4. **Revue du cabinet, avant la clôture** : l'exercice n'a pas besoin d'être clos pour que le cabinet travaille.
   Comptabilité > Exports permet à tout moment un **export provisoire** (FEC, journal, grand livre, balance,
   archive des pièces), marqué « provisoire » (nom du fichier, date et heure d'export), et un profil **Cabinet**, en
   lecture seule, voit pièces, écritures, journal, grand livre et balance sans rien pouvoir modifier. Une
   indication « modifié depuis le dernier export » signale ce qui a changé. Quand le cabinet a validé, on
   enregistre « Validé par le cabinet le … » (date, nom libre, remarque facultative).
5. **Clôturer l'exercice** (administrateur, confirmation écrite, seulement après la validation du cabinet) : les écritures ne peuvent plus être modifiées
   ni supprimées. L'application produit les exports **définitifs** (archive des écritures, pièces et relevés, FEC, journal,
   grand livre, balance), puis ouvre l'exercice suivant avec le **report à nouveau** automatique (banque, caisse, créances,
   dettes, immobilisations, résultat). Un contrôle vérifie que les soldes de départ égalent les soldes de fin.
6. **Affectation du résultat** : décidée par l'assemblée, elle se saisit ensuite dans l'exercice ouvert, avec la date
   et l'instance (texte libre) et, en option, le procès-verbal.

### Régularisations de fin d'exercice (écritures d'inventaire)

En engagement, une pièce se rattache à l'exercice de sa **date** ; ce qui concerne un autre exercice se
corrige par des régularisations, que l'application **propose** à partir de ce qu'elle sait, au lieu de les
faire chercher :

1. **Période concernée** : chaque ligne de pièce peut porter une période de service (du … au …), facultative.
   Sans elle, la période est la date de la pièce.
2. **Charges et produits constatés d'avance** : une pièce de l'exercice dont la période déborde sur le suivant
   (assurance annuelle, cotisation encaissée d'avance, stage de l'été suivant payé en décembre) est proposée avec le
   prorata calculé (comptes 486 et 487 d'après les sources consultées, à valider).
3. **Charges à payer** : une pièce reçue en janvier dont la période tombe en décembre est proposée comme charge de
   l'exercice clos. Même idée pour un **produit à recevoir** (service rendu non encore facturé).
4. **Intérêts courus** de chaque emprunt, calculés d'après l'échéancier.
5. **Dotations aux amortissements** (voir 11 bis).
6. **Stock** (boissons, glaces, marchandises de la buvette) : saisie facultative de la valeur en fin d'année,
   puisque le compte de résultat du cabinet comporte une variation de stock.
7. **Autres** : bons cadeaux et stages vendus à venir (déjà prévus), subventions notifiées non reçues (déjà
   suivies par la convention).

Règles : une régularisation n'est proposée que si son montant dépasse un **seuil réglable** (elle n'est utile
que lorsqu'elle pèse sur le résultat) ; chacune se relit, se modifie ou se refuse avant d'être passée ; toutes
sont **extournées** au premier jour de l'exercice suivant pour ne pas fausser l'année qui commence.

**À valider avec le cabinet** : comptes retenus, seuil, traitement du stock.

## 13. Corriger une erreur (parcours ajouté)

- Mauvais rapprochement : annuler depuis la ligne ou la pièce ; elle retourne dans les files.
- Mauvaise saisie en caisse : modifier tant que rien n'est relié à la banque, sinon annuler (contre-passation
  visible) et ressaisir.
- Doublon : signalé à la saisie et dans les contrôles ; on garde une pièce, on annule l'autre.
- Facture émise erronée : avoir puis nouvelle facture.
- **Période verrouillée, exercice non clos** : un administrateur déverrouille avec motif, corrige, reverrouille.
- **Exercice clos** : **on ne le rouvre pas.** Une erreur découverte plus tard, par exemple par le cabinet, se
  corrige par une écriture enregistrée à la **date du premier jour de l'exercice ouvert**, avec la **mention
  de sa date d'origine** et de son motif. L'écriture initiale n'est jamais modifiée.

## 13 bis. Droits, traçabilité et exports

### Profils et droits

- Profils : **Administrateur**, **Saisie**, **Lecture**, **Cabinet** (lecture seule étendue aux écritures, au journal, au
  grand livre, à la balance et aux exports provisoires) et **Bénévole** (ses propres notes de frais, désactivé par défaut).
- Le droit se règle toujours **par partie du menu** : Dépenses, Notes de frais, Ventes, Comptoir, Caisse, Banque,
  Conventions, Emprunts, Inventaire, Budget, Comptabilité, Archives. « Aucun accès », « Lecture seule » ou « Lecture et
  saisie » ; une partie sans accès disparaît du menu, du tableau de bord et des compteurs.
- **Réservé aux administrateurs** : verrouiller et déverrouiller une période, clôturer, passer les régularisations
  et les dotations, modifier le compte d'une catégorie, restaurer une sauvegarde, gérer les utilisateurs et les réglages.

### Traçabilité

- Un **journal d'activité** non modifiable enregistre qui a fait quoi et quand : création, modification, annulation,
  rapprochement, import, verrouillage, clôture, export.
- Chaque pièce et chaque mouvement affiche son **historique** (« modifié par … le … ») ; le journal complet est
  consultable par les administrateurs et filtrable.

### Exports

- Chaque liste s'exporte en CSV avec ses filtres (tout le résultat, pas seulement la page).
- Exports comptables (FEC, journal, grand livre, balance, archive des pièces) : **provisoires** tant que l'exercice
  est ouvert, **définitifs** après la clôture.
- Sauvegardes chiffrées et restauration : inchangées.

## 14. Ce que cela change par rapport à aujourd'hui

- Disparition du module Règles de classement pour les dépenses et recettes ; remplacé par la catégorie habituelle
  du fournisseur et, pour les lignes sans pièce, par des modèles de ligne récurrente.
- Le rapprochement devient une relation _mouvement ↔ pièce avec montant_, valable pour la banque et la caisse,
  avec plusieurs mouvements par pièce et plusieurs pièces par mouvement.
- Les espèces annoncées par OuiRésa cessent d'écrire en caisse.
- Les sorties de caisse créent ou règlent une pièce au lieu d'être « à affecter ».
- Synthèse avant validation pour tout import, relance manuelle des rapprochements.
- Nouveaux : notes de frais, dons et cotisations, échéancier d'emprunt, soldes d'ouverture, liste de contrôle de
  clôture, détection de trous entre deux relevés.
- Comptabilisation à la date de la pièce (engagement) au lieu de la sortie de banque.
- Plusieurs comptes bancaires, verrou de période, clôture irréversible, profil Cabinet, exports provisoires.
- Budget construit par hypothèses dans l'application, estimation de fin d'année au choix.
- Maintenances planifiées, dotations aux amortissements écrites, archives des années passées.

## 15. Décisions

| #   | Question                       | Statut                                                                                                                                                                                                                    |
| --- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Engagement ou trésorerie       | **Décidé : engagement** (à faire valider par le cabinet)                                                                                                                                                                  |
| 2   | Historique avant 2026          | **Décidé : conservé en lecture seule** dans un espace Archives (recherche et export, hors comptabilité) ; comparaisons annuelles depuis le fichier de compte de résultat                                                  |
| 3   | Chèques reçus                  | **Décidé : « valeurs en main »**, rapprochées d'une remise en banque                                                                                                                                                      |
| 4   | Règles de classement           | **Décidé : supprimées** pour dépenses et recettes ; modèles de ligne récurrente pour les lignes sans pièce, sans jamais passer devant le classement d'une pièce                                                           |
| 5   | Attestation sur l'honneur      | **Décidé : autorisée**, plafond par défaut 30 €, modifiable                                                                                                                                                               |
| 6   | Subvention                     | **Décidé : constatée à la notification** (engagement), suivie par les crédits bancaires, « Solder » à tout moment ; source à vérifier                                                                                     |
| 7   | Plateforme de dons             | **Décidé : aucune pour le moment**                                                                                                                                                                                        |
| 8   | Budget                         | **Décidé** : vue d'après les pièces (réalisé, prévu, écart), trésorerie en second onglet ; estimation de fin d'année au choix, méthodes comparables ; budget construit par hypothèses dans l'application, plus de tableur |
| 9   | Démarrage                      | **Décidé : 1er janvier 2026**, base remise à zéro, périodes verrouillées au fil des mois                                                                                                                                  |
| 10  | Dotations aux amortissements   | **Proposé et accepté par défaut** : écrites par l'application, relues puis passées en un clic ; durées validées par le cabinet                                                                                            |
| 11  | Clôture                        | **Décidé** : verrou mensuel réversible, clôture annuelle irréversible après validation du cabinet (exports provisoires possibles avant), correction après clôture au premier jour de l'exercice ouvert                    |
| 12  | Import CSV de banque           | **Reporté**                                                                                                                                                                                                               |
| 13  | Caisse enregistreuse (buvette) | **Décidé** : module facultatif, une facture par vente, prévu pour 2027                                                                                                                                                    |
| 14  | Axe d'analyse                  | **Décidé** : nom générique, une valeur par ligne, désactivable                                                                                                                                                            |

Reste à valider avec le cabinet : engagement, liste des pièces acceptables, subvention et fonds dédiés, abandon
de frais et reçu fiscal, régularisations de fin d'exercice, dotations.

## 16. À se renseigner (sources officielles) avant développement

- Réglementation sur les logiciels de caisse pour une association non assujettie à la TVA.
- Fait générateur et comptes d'une subvention (ANC 2018-06) ; fonds dédiés.
- Contributions volontaires en nature : comptes 86 et 87 et présentation.
- Reçu fiscal : modèle officiel, conditions, mentions, conservation.
- Pièces justificatives acceptables, attestation sur l'honneur, conservation.
- Barème des indemnités kilométriques (si le module est utilisé).
- Acompte reçu avant facture (traitement comptable).
- Instruire le **bilan 2025** (actif et passif) du cabinet : à fournir par l'association avant de reprendre les
  soldes d'ouverture.
- Compteurs de maintenance (heures moteur…) : reportés, les échéances sont par date pour commencer.

## 17. Découpage en lots de développement (proposition)

Chaque lot se livre et se teste seul. L'ordre suit les dépendances ; le critère d'acceptation du dernier lot
d'ensemble est de **rejouer 2026 avec les vrais fichiers**.

| Lot | Contenu                                                                                                                                                                        | Dépend de |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------- |
| 0   | Réponses du cabinet (engagement, pièces, régularisations, dotations) et bilan 2025                                                                                             |           |
| 1   | **Archives** : copie des années avant 2026 en lecture seule (à faire **avant** toute remise à zéro)                                                                            |           |
| 2   | **Cœur** : pièce à lignes ventilées et statuts, axe d'analyse, rapprochement mouvement-pièce avec montants, comptes bancaires multiples, verrou de période, journal d'activité | 0         |
| 3   | **Dépenses** (photo ou fichier, brouillon, fournisseur, échéance, paiement) et **notes de frais**                                                                              | 2         |
| 4   | **Caisse** nouvelle (entrées et sorties liées aux pièces, modification, valeurs en main, contrôles)                                                                            | 2, 3      |
| 5   | **Banque** : import avec synthèse, relance, virements entre comptes, regroupements, modèles récurrents, fin des règles                                                         | 2, 4      |
| 6   | **Ventes** : statut unique, surcharge de classement, import OuiRésa (espèces annoncées), commission de plateforme, acompte                                                     | 2, 4, 5   |
| 7   | **Tableau de bord**, compteurs du menu, mode traitement                                                                                                                        | 3 à 6     |
| 8   | **Conventions** (suivi par la banque, solder, financeur), dons et cotisations, reçus                                                                                           | 2, 5      |
| 9   | **Mise en route 2026** : soldes d'ouverture, rejouer 2026, premiers verrous, passage en production par restauration                                                            | 1 à 7     |
| 10  | **Emprunts**, régularisations de fin d'exercice, dotations, profil Cabinet, exports provisoires, clôture                                                                       | 2, 5, 9   |
| 11  | **Budget par hypothèses**, estimation de fin d'année au choix                                                                                                                  | 2, 10     |
| 12  | **Inventaire** : maintenances planifiées, liens avec les lignes de pièces, immobilisations, sorties de biens                                                                   | 2, 10     |
| 13  | **Caisse enregistreuse** (buvette), prévue pour 2027                                                                                                                           | 4, 6      |
| 14  | Import CSV de banque, reçus fiscaux générés, notifications                                                                                                                     |           |

Le lot 9 est le premier qui peut servir en production ; les lots 10 à 12 peuvent suivre au fil de 2026 et de 2027.
