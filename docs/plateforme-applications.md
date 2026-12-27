# Plateforme d'applications : plan de développement

**Statut : décidé le 2026-12-15, développement en cours.** Les maquettes cliquables sont dans
[maquettes/](maquettes/) (voir son [README](maquettes/README.md) pour les écrans et leur logique). Ce document
dit **comment** on construit, dans quel ordre, et ce qui reste risqué.

## Décisions

- Tout le monde arrive sur l'**accueil** ; la barre du haut permet de changer d'application.
- **10 applications** : Caisse, Dépenses, Ventes, Adhésions, Trésorerie, Budget, Comptabilité, Matériel, Équipe,
  Partenaires, plus Administration pour les administrateurs. Définies dans `src/lib/domain/apps.ts`.
- **Regroupées le 27/12/2026** (0.1.45) : Caisse entre dans **Ventes** (bouton « Ouvrir la caisse »), Adhésions et Partenaires
  deviennent **Contacts**. Les droits gardent un niveau par partie (`accessAreas` dans `apps.ts`) ; les accès déjà
  enregistrés ne changent pas.
- **Pas de rôle enregistré** : un niveau d'accès par application (Complet, Saisie limitée, Lecture seule, Aucun).
  Les « rôles » ne sont que des modèles qui pré-remplissent le tableau à la création.
- **Caisse** : l'accueil a la _saisie limitée_ (encaisser, clôturer, compter) ; **seule la direction** modifie les
  produits et les prix (accès complet).
- **Trésorerie** remplace Banque et accueille les espèces (écarts, sorties à affecter, chèques) : même gestes que le
  rapprochement bancaire. L'accueil n'y a pas accès.
- **Exercice** : chaque application repart de l'exercice en cours ; il reste choisi d'un onglet à l'autre.
- **Reste prévu** (Budget) : prévu d'abord en saisie sur place (exception à la règle « voir et modifier séparément »),
  remplacé le 20/12/2026 par un montant-bouton qui ouvre le calcul du reste proposé (`/budget/reste`), où se corrige
  le poste avec un motif. Seul le calendrier de temps reste une exception.
- **Vente au comptoir** : client facultatif.
- **Les URL ne changent pas** : la navigation change, pas les adresses. Seules des pages nouvelles apparaissent.

## Principe de construction

On livre par lots **utilisables seuls**, chacun terminé par ses tests (unitaire, intégration, e2e avec axe), la mise à
jour du manuel (`/aide`) et des documents (`docs-update`). Chaque lot est publiable : on ne laisse jamais
l'application à moitié convertie. Le lot 1 ne touche pas aux droits ; le lot 2 est le seul à migrer des données.

## Lots

| Lot | Contenu                                                                                                                                                                                                                                                                                                                  | Risque                                                        |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| 0   | **Définition des applications** dans le domaine (`apps.ts`) : onglets, pages propres, application d'une page. Aucun écran. _Fait._                                                                                                                                                                                       | faible                                                        |
| 1   | **Coquille** : barre du haut, sélecteur d'applications, accueil (raccourcis, « à faire pour vous »), cadre d'application avec onglets et fil d'Ariane, à la place du menu latéral. Droits actuels inchangés : une application s'affiche si l'on peut ouvrir au moins un de ses onglets. Mobile. Publiable seul (0.1.19). | moyen : e2e qui cherchent des liens du menu                   |
| 2   | **Accès par application** : niveaux par application (dont _saisie limitée_), modèles de départ, écran d'accès de la maquette. Migration des rôles et droits existants vers les niveaux, sur SQLite et MariaDB (une migration chacune), avec sauvegarde préalable et retour possible. Le rôle technique disparaît.        | **élevé : données en production, 57 fichiers lisent le rôle** |
| 3   | **Équipe** : absorbe le profil « salarié » et `timeAccess` : saisie limitée = ses heures, lecture = lit toute l'équipe, complet = planifie.                                                                                                                                                                              | moyen                                                         |
| 4   | **Saisie limitée par application** : Matériel (fiches à compléter à la suite, marquer une tâche faite), Dépenses (proposer un brouillon), Adhésions et Partenaires (ajouter et corriger, sans supprimer), Caisse (sans l'onglet Produits). Règles d'accès par chemin et méthode (`access.ts`).                           | moyen                                                         |
| 5   | **Trésorerie et Adhésions** : scission des pages `/caisse` (comptage dans Caisse, écarts, sorties, chèques dans Trésorerie), onglet « Espèces et chèques » regroupé, accès séparés.                                                                                                                                      | moyen                                                         |
| 6   | **Pages d'ouverture** par application (Dépenses, Ventes, Trésorerie, Budget : chiffres et « à faire ici ») ; le tableau de bord actuel disparaît ; **reste prévu en saisie sur place**.                                                                                                                                  | moyen                                                         |
| 7   | **Exercice par application** dans la barre, et **recherche globale** (contacts, factures, dépenses, matériel, adhérents) limitée aux applications accessibles.                                                                                                                                                           | moyen                                                         |
| 8   | **Caisse enregistreuse** : écran tactile (grille de produits, ticket, client facultatif, monnaie à rendre), journée, comptage.                                                                                                                                                                                           | moyen                                                         |
| 9   | **Finition** : manuel `/aide` repris, `journeys.md`, `DAT.md`, accessibilité (focus, Échap, tailles), suppression de l'ancien menu et du code mort, notes de version.                                                                                                                                                    | faible                                                        |

Ordre : 0, 1, puis 2 à 5 dans cet ordre (les droits avant les découpages), 6, 7, 8, 9. Les lots 6 à 8 sont
interchangeables entre eux.

## Points d'attention

- **Modules facultatifs** (`modules.ts`) : un onglet dont le module est désactivé disparaît ; une application sans onglet
  disparaît. Déjà géré par `openApps` en entrée.
- **File « à traiter à la suite »** (`queues.ts`, bandeau `QueueBanner`) : à conserver dans le cadre d'application.
- **Compteurs du menu** (`counters`) : ils alimentent maintenant les pastilles des tuiles et la cloche. Le compteur de la banque est la clé `/banque/operations?etat=a-traiter`, donc sur l'onglet « À traiter ».
- **Données de production** : les serveurs ne sont pas tous à jour (voir la mémoire de déploiement) ; la migration du lot 2
  doit se tester sur une copie de la vraie base avant publication.
- **Le salarié et `/`** : aujourd'hui redirigé vers `/temps` ; avec l'accueil pour tous, il arrive sur l'accueil.

## Équipe : actions et événements (2026-12-27)

Équipe a deux zones d'accès : `equipe` (temps de travail) et `actions` (actions et événements). Un bénévole peut ainsi voir
les actions sans jamais voir les heures. Complet : tout créer et confier. Saisie limitée : ses propres actions. Lecture
seule : consulter. Voir [journeys.md](journeys.md).

## Équipe et Mes heures (2026-12-19)

Le temps de travail est séparé en deux applications qui partagent un seul niveau d'accès (`equipe`, voir `levelFrom` dans `apps.ts`) :

- **Équipe** (direction, bureau) : planning annuel, bandeau des personnes en retard de saisie, contrats. Une personne en saisie limitée ne la voit pas.
- **Mes heures** (toute personne dont le compte est lié à une fiche) : la journée du jour avec le prévu, la semaine, le mois et l'année (même calendrier que la fiche), ce qui reste à faire, l'écart au prévu, et le réglage du rappel du soir.

Le rappel du soir est une notification push du navigateur (Web Push, clés VAPID générées au premier usage et stockées dans `PushConfig`, sans dépendance : `services/push.ts`). La notification est sans contenu, le service worker `static/sw.js` affiche le message. Chaque salarié abonne ses appareils depuis Mes heures > Régler le rappel (`PushSubscription`). L'envoi est déclenché par une tâche planifiée de l'hébergement qui appelle `/rappels/soir` avec un jeton (Réglages > Rappels du soir) ; un seul envoi par jour. Règle : `needsReminder`, service `employeesToRemind`. `PushConfig` et `PushSubscription` ne sont pas dans les sauvegardes : après une restauration sur un autre serveur, les salariés réactivent leurs notifications.
