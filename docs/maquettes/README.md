# Maquettes : plateforme d'applications et accès (proposition, à valider)

> Les maquettes **Adhérents**, **Communication** et **Message reçu** appartiennent à la [feuille de route](../roadmap/README.md) ([fiche](../roadmap/communication-courriels.md)) : onzième application proposée, pas encore décidée.

Rien n'est développé. Ouvrir [index.html](index.html) dans un navigateur (aucun serveur nécessaire). La barre noire du
haut permet de **voir comme** une autre personne et de passer d'une maquette à l'autre. Noms et chiffres fictifs.

| Fichier                                          | Ce qu'il montre                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [index.html](index.html)                         | L'accueil (pour tous) : raccourcis, applications, « à faire pour vous »                                                                                                                                                                                                                                                                               |
| [application.html](application.html)             | Le cadre d'une application : sélecteur, onglets, actions, fil d'Ariane                                                                                                                                                                                                                                                                                |
| [acces.html](acces.html)                         | Donner des accès à une personne : modèles de départ, tableau, aperçu                                                                                                                                                                                                                                                                                  |
| [mobile.html](mobile.html)                       | Les mêmes écrans sur téléphone                                                                                                                                                                                                                                                                                                                        |
| `application.html?app=banque&tab=3&as=directeur` | Trésorerie, onglet Espèces et chèques (écarts, sorties, chèques)                                                                                                                                                                                                                                                                                      |
| `application.html?app=caisse&as=accueil`         | Caisse enregistreuse ; `&tab=3` : comptage des espèces                                                                                                                                                                                                                                                                                                |
| `application.html?app=depenses&search=voile`     | Recherche ; `&year=2025` : exercice clôturé                                                                                                                                                                                                                                                                                                           |
| `application.html?app=caisse&tab=1&as=accueil`   | Caisse : journée (`&tab=2` : produits)                                                                                                                                                                                                                                                                                                                |
| `application.html?app=budget&as=chef`            | Budget : synthèse ; `&tab=2&edit=1` : mise à jour du reste prévu                                                                                                                                                                                                                                                                                      |
| `application.html?app=materiel&as=salarie`       | Matériel en saisie limitée ; `&fiche=1` : compléter une fiche                                                                                                                                                                                                                                                                                         |
| [encaisser.html](encaisser.html)                 | Une seule entrée « Encaisser » : quoi, puis comment, puis les détails (audit U-06, à valider)                                                                                                                                                                                                                                                         |
| [paiement-depense.html](paiement-depense.html)   | Un seul bloc « Paiement » : À payer, Payée (déclarée), Confirmée par la banque (audit U-20, à valider)                                                                                                                                                                                                                                                |
| [inventaire-graphe.html](inventaire-graphe.html) | Inventaire en graphe ; `?mode=edit` : glisser-déposer ; `?vocab=foot` ou `tt` : autre association ; `?w=390` : largeur téléphone                                                                                                                                                                                                                      |
| [adherents.html](adherents.html)                 | Adhésions > Adhérents (proposition roadmap) : liste avec catégories, cotisation et licence à jour à une date (`?au=2027-01-02`), filtre par année, clients non adhérents, personne créée à la main, états des courriels, fiche (`?vue=fiche&p=5`), import OuiRésa (`?vue=import`, `?vue=controle`), validité et titres reconnus (`?vue=regles`)       |
| [communication.html](communication.html)         | Application « Communication » (proposition roadmap) : envois, public, destinataires, message en Markdown, envoi, suivi, audiences, adresses écartées. `?vue=brouillon`, `public`, `destinataires`, `message`, `envoyer`, `suivi` ; `?tab=1` audiences, `?tab=2` adresses à surveiller (`?vue=marquer`) ; `&as=accueil` : saisie limitée (pas d'envoi) |
| [equipe-actions.html](equipe-actions.html)       | Équipe : actions, événements et agendas (proposition roadmap). `#mon-agenda`, `#agenda`, `#agenda-temps`, `#pilotage`, `#evenements` ; « Voir comme » change de personne                                                                                                                                                                              |
| [courriel.html](courriel.html)                   | Le message tel que reçu (gabarit unique ; `?mode=sombre`, `?w=390`), sa version texte, ses en-têtes, la page publique de désinscription                                                                                                                                                                                                               |

## Décisions prises (2026-12-15)

- **Tout le monde arrive sur l'accueil** ; le sélecteur « Applications » permet d'en changer à tout moment.
- **Pas de rôle enregistré.** Une personne a un **niveau d'accès par application**, rien d'autre. Les « rôles »
  (Accueil, Salarié…) ne sont que des **modèles de départ** qui pré-remplissent le tableau à la création ; on peut en
  cocher plusieurs (le niveau le plus haut l'emporte) puis ajuster. Modifier un modèle plus tard ne change pas les
  personnes déjà créées.
- **10 applications** : Adhésions devient une application à part (adhérents, cotisations, reçus fiscaux).
- **Banque devient Trésorerie** (onglets Banque, Espèces et chèques, Emprunts).
- **L'exercice n'est pas mémorisé d'une application à l'autre** : chaque application repart de l'exercice en cours ; il
  reste choisi quand on change d'onglet dans la même application.
- **Vente au comptoir** : le client est facultatif (anonyme par défaut), on peut en associer un.
- **Les espèces sont réparties selon le geste** : l'accueil ou le directeur encaisse, compte et clôture dans _Caisse_ ;
  le directeur justifie les écarts et affecte les sorties d'espèces dans _Trésorerie > Espèces et chèques_, avec le
  reste des mouvements sans pièce (même geste que le rapprochement bancaire, voir principe 2 de
  [parcours-cibles.md](../parcours-cibles.md)).

## Inventaire en graphe (2026-12-21, réalisé en v0.1.28)

Réalisé dans l'application : Matériel > Graphe (`/inventaire/graphe`) et `/inventaire/graphe/reorganiser`.

- **Mêmes mots pour toutes les associations** : Établissement > Famille > Parc > Ensemble > Équipement (voile, football,
  tennis de table…). « Catégorie » et « Flotte » sont abandonnés à l'affichage ; « Famille » évite la confusion avec les
  catégories d'âge d'un club de sport.
- Un équipement peut se ranger **directement sous un parc**, sans ensemble.
- Étape 1 : consulter (arbre, fiches, modification d'une fiche) ; étape 2 : réorganiser, sur un écran à part.
- Un déplacement n'a pas de confirmation propre : ce qui bouge est coloré tant qu'il n'est pas appliqué.
- Téléphone : l'arbre devient un plan indenté ; on déplace par « Déplacer vers… », sans glisser.
- Quitter la page avec des modifications non enregistrées demande confirmation (réalisé dans l'appli pour tous les
  formulaires, voir `docs/journeys.md`).

## Principes

1. **Une application = un métier.** On y entre pour une raison (encaisser, payer, suivre le budget).
2. **Trois niveaux de navigation, jamais plus** : l'accueil, les onglets de l'application, le fil d'Ariane.
3. **Les actions sont au même endroit** : en haut à droite de l'application, et sur l'accueil pour les plus courantes.
4. **On ne montre que ce qui concerne la personne** : applications, onglets et boutons suivent ses accès.
5. **Un seul vocabulaire d'accès** : Complet, Saisie limitée, Lecture seule, Aucun accès.

## Du menu actuel aux applications

| Application    | Reprend (menu actuel)                                                           |
| -------------- | ------------------------------------------------------------------------------- |
| Caisse         | Caisse enregistreuse (`/comptoir`), comptages et clôture (`/caisse`)            |
| Dépenses       | Factures et frais (`/depenses`)                                                 |
| Ventes         | Devis, Factures clients (`/ventes`), Autres recettes (`/operations`)            |
| Adhésions      | Cotisations et reçus (`/operations/cotisations`, `/operations/recus`)           |
| Trésorerie     | Banque (`/banque`), espèces à affecter, écarts et chèques (`/caisse`), Emprunts |
| Budget         | Budget (`/budget`)                                                              |
| Comptabilité   | Comptabilité (`/exports`), Archives                                             |
| Matériel       | Inventaire (`/inventaire`)                                                      |
| Équipe         | Temps de travail (`/temps`)                                                     |
| Partenaires    | Contacts, Conventions                                                           |
| Administration | Réglages, réservé aux administrateurs                                           |

Dans la barre du haut : cloche « à faire », aide, menu personnel.

## Modèles de départ proposés

C complet, SL saisie limitée, L lecture seule, - aucun accès.

| Modèle                 | Caisse | Dépenses | Ventes | Adhés. | Trésor. | Budget | Compta | Matériel | Équipe | Partenaires |
| ---------------------- | :----: | :------: | :----: | :----: | :-----: | :----: | :----: | :------: | :----: | :---------: |
| Administrateur         |   C    |    C     |   C    |   C    |    C    |   C    |   C    |    C     |   C    |      C      |
| Direction              |   C    |    C     |   C    |   C    |    C    |   C    |   C    |    C     |   C    |      C      |
| Trésorier·ère          |   C    |    C     |   C    |   C    |    C    |   L    |   C    |    L     |   L    |      C      |
| Responsable d'activité |   -    |    SL    |   L    |   -    |    -    |   C    |   -    |    C     |   C    |      L      |
| Accueil                |   C    |    -     |   L    |   SL   |    -    |   -    |   -    |    L     |   SL   |     SL      |
| Salarié·e              |   -    |    -     |   -    |   -    |    -    |   -    |   -    |    SL    |   SL   |      -      |
| Cabinet comptable      |   -    |    L     |   L    |   L    |    L    |   L    |   L    |    -     |   -    |      -      |
| Lecture (bureau, CA)   |   L    |    L     |   L    |   L    |    L    |   L    |   L    |    L     |   -    |      L      |

**Saisie limitée**, selon l'application : _Équipe_ = ses propres heures seulement ; _Matériel_ = compléter des fiches et
marquer une tâche faite, sans créer ni supprimer ; _Dépenses_ = proposer une dépense (brouillon) sans la valider ;
_Adhésions_ et _Partenaires_ = ajouter et corriger, sans supprimer. Les onglets non accessibles ne sont pas affichés.

## Points encore à traiter

- Questions restantes : qui modifie les prix et les produits de la Caisse (accueil ou direction) ? Le reste prévu se met à jour sur une page à part (règle « voir et modifier séparément ») : est-ce assez rapide pour 15 postes ?
- **Recherche globale** : maquettée (barre du haut, raccourci « / », résultats limités aux applications accessibles) ; reste à décider ce qu'elle indexe et le comportement sur téléphone (bouton loupe qui déplie la barre).
- **Exercice** : maquetté dans la barre, uniquement pour les applications qui en dépendent ; un exercice clôturé grise les boutons d'ajout.
- **Calendrier de temps** : exception existante (saisie sur place) à conserver dans Équipe.
- **Cloche** : doublon avec « À faire pour vous » ; la supprimer ou la faire mener à l'accueil.
- **Accessibilité** : styles de focus, fermeture du sélecteur par Échap, taille des étiquettes.
- Contenu réaliste des applications autres que Dépenses et Équipe (seul le cadre est maquetté).

## Ce que cela change dans le code (estimation à confirmer)

- `areas` dans `permissions.ts` devient la liste des 10 applications (+ Administration). Conversion des droits
  existants : Autres recettes → Ventes ; cotisations et reçus → Adhésions ; Emprunts et banque → Trésorerie.
- Le rôle technique (`ADMIN`, `EDITOR`, `VIEWER`, `ACCOUNTANT`, `STAFF`) disparaît au profit des seuls niveaux par
  application ; un administrateur reste celui qui a l'accès complet à Administration. Prévoir la migration.
- Nouveau niveau « saisie limitée », à définir page par page.
- `+layout.svelte` : barre du haut à la place du menu latéral ; une page d'ouverture et des onglets par application.
  **Les URL ne changent pas**, les signets restent valables.
- Tableau de bord actuel découpé : files d'attente → « À faire » de l'accueil et de l'application concernée.
- Mise à jour du manuel (`/aide`), de `journeys.md` et des tests e2e de navigation.
