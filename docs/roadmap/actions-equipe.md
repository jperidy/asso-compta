# Actions de l'équipe, événements et agendas

**Statut : Développée** (2026-12-27, publiée en 0.1.46). Recoupe : temps de travail, maintenances, notifications.
Maquette : [equipe-actions.html](../maquettes/equipe-actions.html). Usage : [journeys.md](../journeys.md). Technique : [DAT.md](../DAT.md).

## 1. En bref

Une **action** a un responsable, des personnes informées, une échéance, une durée estimée et un statut. Un **événement**
regroupe ses actions préalables et dit s'il est prêt. Une maintenance planifiée devient une action, sans double saisie.
Les actions se placent dans les heures déjà prévues au planning, ce qui montre si la charge tient.

Recommandation : construire d'abord les actions, le pilotage et les agendas (lots 1 et 2), puis les événements.

## 2. Besoin

- En tant que direction, je veux confier une maintenance ou une autre tâche à quelqu'un, avec une date et une durée.
- En tant que direction, je veux savoir si tout ce qui précède un événement est fait, et dans les temps.
- En tant que responsable d'une action, je veux la voir dans mon agenda et la placer dans mes journées.
- En tant que personne informée, je veux suivre l'avancement sans avoir à le demander.

**Hors périmètre** : messagerie, gestion de projet complète (chemin critique), synchronisation avec un agenda externe.

## 3. Options étudiées

| Choix               | Options                                   | Recommandation                                                                                                           |
| ------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Où le mettre        | Nouvelle application, ou onglets d'Équipe | **Équipe**, avec un droit distinct de celui des heures : un bénévole voit les actions, jamais les heures ni les contrats |
| Maintenances        | Copier dans les actions, ou relier        | **Relier** : une seule échéance, un seul « fait », qui écrit au journal du matériel                                      |
| Parents et enfants  | Arbre libre, ou niveaux fixes             | **Événement > action > sous-action**. Au-delà, l'agenda et le tableau deviennent illisibles                              |
| Ordre entre actions | Aucun, ou « attend la fin de »            | **« Attend la fin de »**, une ou plusieurs actions (0.1.48), facultatif                                                  |
| Temps               | Durée seule, ou créneaux placés           | **Créneaux par jour** (jour et durée, sans heure de début) : assez pour voir la charge                                   |
| Retard              | Statut choisi, ou calculé                 | **Calculé** depuis l'échéance : personne n'a à le déclarer                                                               |

## 4. Proposition fonctionnelle

| Vue                | Question à laquelle elle répond                                                                                                                                                              |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mon agenda         | Qu'est-ce que je fais cette semaine, qu'est-ce qui est en retard, de quoi suis-je informé·e ?                                                                                                |
| Agenda             | Que se passe-t-il ce mois-ci, pour tous ou pour une personne ?                                                                                                                               |
| Agenda et temps    | Les actions tiennent-elles dans les heures prévues ?                                                                                                                                         |
| Pilotage           | Tableau filtrable et triable : en retard, sans responsable… et par période (semaine ou mois, dernier, en cours, prochain, ou deux dates), sur l'échéance, la réalisation ou le travail placé |
| Événements (ajout) | Chaque événement est-il prêt, et sinon à cause de quoi ?                                                                                                                                     |

**Statuts** : À faire, En cours, En attente (motif obligatoire), Faite, Annulée.

**État d'un événement** (seules les actions « avant » comptent)

- _En danger_ : une action indispensable est en retard ou se termine après l'événement.
- _À surveiller_ : une action est à risque, sans responsable, sans date, ou finit la veille, sans marge.
- _Dans les temps_ : aucun de ces cas. _Prêt_ : toutes les actions « avant » sont faites.
- _À clore_ : la date est passée. _Terminé_ : clos, avec ce qu'on garde et ce qu'on change. _Annulé_ : avec un motif.

**Autres règles**

- Un événement peut partir d'un **modèle** (régate, assemblée générale) dont les échéances sont calculées depuis sa date.
  Si la date change, l'application propose de décaler les échéances restantes.
- **Temps libre d'un salarié** = heures prévues ce jour-là dans son planning (`WorkDay.plannedMinutes`), moins ce qui est
  déjà placé. Congé, maladie ou autre absence : zéro. Si le planning change, le temps libre suit et la surcharge est signalée.
  Un bénévole n'a pas de contrat : on montre sa charge, sans limite.
- **Jours fériés** : nommés partout. Ils sont travaillables : si des heures y sont prévues au planning, elles comptent
  (« férié travaillé »), sinon le jour est indiqué non travaillé.
- **Vacances scolaires** : affichées par zone (A, B, C, une ou plusieurs), dans les agendas et au choix de la date d'un événement.
- **Réserver du temps** (cours, encadrement) : facultatif, réduit le temps libre sans toucher aux heures prévues.
- **Proposer une personne** : le responsable d'un événement la propose, la direction valide. « Indispensable » reste à la direction.
- **Responsable sans compte** : le responsable de l'événement, à défaut la direction, note l'avancement à sa place.
- **Risque de retard**, à moins de 14 jours de l'échéance : en attente, sans responsable, bloquée, échéance pendant un congé,
  travail prévu passé sans être terminée, ou pas commencée à 7 jours sans travail à venir.
- **Sans responsable ou sans date** : une action peut n'avoir ni l'un ni l'autre. La déposer dans l'agenda d'une personne en
  fait le responsable, et le jour choisi devient l'échéance. Celle-ci suit le travail placé tant que personne ne la fixe.
  Un salarié peut prendre lui-même une action sans responsable.
- **Liste « À placer »** en onglets, selon la semaine affichée : À confier, Confiées, Sans date, Plus tard.
- **Annuler** demande un motif. Pour une action répétée : sauter cette fois, ou arrêter la répétition.
- **Mettre en attente** demande quoi et une date de relance.
- **Reporter un événement** propose aussi de refaire des actions déjà faites (une réservation, par exemple).
- **Prochaine édition** : reprend les actions d'un événement clos, avec leurs écarts à la date et les notes.
- **Redistribuer** : dans Pilotage, la direction coche plusieurs actions et les confie à une personne.
- **Résumé hebdomadaire** par e-mail le lundi matin : en retard, risque de retard, prévu dans la semaine, actions suivies.
  La direction y voit aussi les événements à surveiller. Rien à dire : pas d'e-mail.
- Le temps passé est **optionnel** (dit dans le champ) et visible du responsable et de la direction. Il **ne remplit jamais les heures travaillées** (décision du 2026-12-14 sur le temps de travail).
- Une action répétée (jour, semaine, mois, 3 mois, 6 mois, an) crée la suivante quand elle est faite, à partir de
  l'échéance prévue ; les fois manquées ne sont pas rattrapées (0.1.47).
- Répétition par jours nommés (tous les jeudis, dernier mardi du mois), intervalle libre et date de fin (0.1.48).
- Reporter une action commencée : elle reste en retard, et le temps restant remplace la durée à placer (0.1.47).

**Droits** : _Complet_ : tout créer et affecter. _Saisie limitée_ : créer et faire avancer ses propres actions, lire celles des
autres. _Lecture_ : consulter. Dans « Agenda et temps », seule la direction voit les heures des autres.

## 5. Proposition technique

- `TeamEvent` : nom, début, fin, responsable.
- `TeamAction` : intitulé, description, nature, responsable, échéance, minutes estimées et passées, statut, motif d'attente,
  date de réalisation, répétition, indispensable, `eventId`, `parentId`.
- `TeamActionDependency` : les actions qu'une autre attend.
- `TeamActionWatcher` (personnes informées), `TeamActionSlot` (jour, minutes), `TeamActionNote` (suivi), `ReservedTime` (temps réservé).
- `EquipmentEvent.actionId` : une action peut couvrir plusieurs matériels. Clore l'action appelle le service d'inventaire
  dans la même transaction. L'échéance n'est écrite que par l'action quand le lien existe.
- Le responsable et les personnes informées sont des `TeamMember` : nom, adresse facultative, et liens facultatifs vers `User`
  (compte), `Employee` (contrat, donc heures) et `Person` (fiche de contact). Un bénévole peut n'avoir que le nom et l'adresse.
- `apps.ts` : deux zones d'accès dans Équipe (« temps de travail », « actions et événements »). Prévoir la conversion des droits.
- Règles pures dans `src/lib/domain/actions.ts` : retard, état d'un événement, risque de retard, charge, répétition.
- Placer, déplacer et retirer se font par **glisser-déposer** (souris et doigt, demandé le 2026-12-27) ; « Placer » reste
  le chemin au clavier et sans JavaScript.
- Sauvegarde et restauration : nouvelles tables à inclure.

**Calendrier scolaire** (API vérifiée le 2026-12-27)

- Jeu `fr-en-calendrier-scolaire` de data.education.gouv.fr, API Explore v2.1, sans clé, Licence Ouverte 2.0 (citer la source).
  Zones A, B, C, Corse et outre-mer ; années 2026-2027 et 2027-2028 déjà publiées.
- Pièges constatés : dates en UTC, à convertir en heure de Paris ; la date de fin est le **jour de la reprise**, donc à exclure ;
  pour le pont de l'Ascension 2027, début et fin sont le même jour, à garder ; écarter la population « Enseignants » ;
  dédoublonner par académie ; l'été 2028 n'a que son début.
- Copie locale en base, mise à jour chaque mois par la tâche planifiée et par un bouton dans Réglages. Si l'API ne répond pas,
  on garde les dernières dates et on affiche leur âge. L'agenda ne dépend jamais de l'API pour s'ouvrir.
- Jours fériés : `publicHolidays` de `worktime.ts` les calcule déjà (métropole ; pas les deux jours d'Alsace-Moselle).

## 6. Découpage en lots

Ordre validé le 2026-12-27 : l'événement est le besoin central, il passe avant le planning des heures.

| Lot | Contenu                                                                                 | Risque                                                                    |
| --- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| 1   | Actions, Pilotage, Mon agenda, personnes sans compte, compteurs, redistribution, droits | Moyen (conversion des droits)                                             |
| 2   | Événements : avant et après, état, report, clôture, prochaine édition, sous-actions     | Moyen                                                                     |
| 3   | Résumé hebdomadaire                                                                     | Dépend de l'envoi d'e-mails, voir [notifications.md](../notifications.md) |
| 4   | Lien avec les maintenances, répétition                                                  | Moyen (données existantes) ; à avancer selon la saison                    |
| 5   | Agenda de l'équipe, jours fériés, vacances scolaires                                    | Faible                                                                    |
| 6   | Agenda et temps, glisser-déposer, puis temps réservé si utile                           | Moyen ; après information des salariés                                    |

## 7. Risques et points d'attention

- **Trop de saisie** : seuls l'intitulé, l'échéance et la durée doivent être obligatoires.
- **Suivi individuel des salariés** : temps estimé et passé par personne sont des données sensibles. **À vérifier** avant
  le lot 5 : information des salariés et durée de conservation (CNIL).
- **Trop de messages** : un résumé hebdomadaire plutôt qu'un message par changement.

## 8. Questions ouvertes

Aucune sur le périmètre. Reste à l'association : informer les salariés avant d'activer « Agenda et temps » et fixer la durée
de conservation du temps passé (partie 7).

## 9. Décisions

**2026-12-27**

1. Un bénévole responsable d'une action **n'a pas forcément de compte**. Les bénévoles n'ont pas de contrat.
2. **100 % des heures prévues** peuvent aller aux actions : pas de réglage par personne.
3. **Un seul responsable** par action, et des sous-actions, tant que cela reste simple à administrer et à suivre.
4. Seule la **direction** affecte une action à quelqu'un d'autre.
5. Signalement dans l'application, et **résumé hebdomadaire** avec les actions planifiées de la semaine et celles qui
   sont ou seraient en retard.
6. Le responsable d'un événement peut **proposer** une personne, la direction valide.
7. Le **temps passé** est gardé, clairement optionnel.
8. **Réserver du temps** pour des cours : besoin confirmé le 2026-12-27.
9. Événements et résumé hebdomadaire **avant** « Agenda et temps » : ordre des lots validé.
10. Le temps disponible d'un salarié est celui **prévu dans son planning**.
11. Jours fériés affichés et travaillables ; vacances scolaires importées automatiquement, zones **A, B et C** affichées au départ.

**2026-12-28**

12. « Événement » devient **« Projet »** dans l'application : le mot évoquait une fête. Sa date s'appelle « date visée ».
    Les anciennes adresses `/actions/evenements` renvoient aux nouvelles ; `TeamEvent` garde son nom dans le code.
    Le reste de ce document emploie encore l'ancien mot.

## 9 bis. Audit du 2026-12-27

Regard extérieur demandé par le propriétaire, mené par un agent d'IA dans le rôle d'un consultant en gestion de projet et
en management, et non par un professionnel. Sept scénarios joués dans la maquette, 15 constats.

- **Corrigé dans la maquette** : événement « Dans les temps » malgré des actions à risque ; retards absents du résumé de la
  direction ; annulation sans trace ; risque fondé sur le seul placement ; report qui oubliait les réservations faites ;
  redistribution une par une ; relais d'un bénévole non prévenu ; heures « libres » trompeuses ; événement jamais clos ;
  pas de compteur ni de relance ; téléphone trop long ; créneaux et temps passé visibles entre collègues.
- **Décidé depuis** : décisions 6 à 9.
- **À vérifier** : information des salariés et durée de conservation
  ([CNIL](https://www.cnil.fr/fr/controle-de-lactivite-des-personnes-employees)) ; ce qu'un suivi de charge implique pour
  des bénévoles, qui n'ont pas de lien de subordination.

## 9 quater. Revue du 2026-12-28

Revue du code et de l'usage, menée par un agent d'IA avec le regard d'un responsable de projet et d'équipe, et non par un professionnel.

- **Corrigé** : sous-actions et attentes perdues à la répétition ; attente libérée sans alerte par une annulation ; matériel ajouté
  à un parc oublié à la répétition suivante ; avancement invisible d'une maintenance de parc ; lien visible d'un seul côté
  (« Attendue par », annonce de ce qui peut commencer, rappel avant de reporter ou d'annuler) ; répétitions mensuelles absentes
  de l'agenda des mois suivants.

## 9 ter. Audit de l'application du 2026-12-27

Second regard, sur l'application réelle, aussi mené par un agent d'IA et non par un professionnel. Sept scénarios, 13 constats.

- **Corrigé** : travail placé pendant une absence sans alerte ; alerte éteinte dès qu'un peu de travail est placé ; surcharge
  invisible avant de placer ; personne non prévenue d'une action confiée ou retirée ; relais sans moyen d'écrire ; actions
  d'un modèle nées en retard, et « reportées » quand c'est l'événement qui bouge ; heures libres comptées sur des jours
  passés ; « Placer » ouvert sur une semaine finie ; doublons chez le relais ; pages longues sur téléphone ; action
  indispensable annulée sans effet sur l'état ; résumé annoncé alors que l'envoi n'est pas réglé.
- **À décider par l'association** : demander l'accord d'un bénévole avant de compter l'action comme couverte ; qui replace le
  travail d'une personne absente (aujourd'hui : la direction ou la personne, à la main).

## 10. Sources

Calendrier scolaire : https://data.education.gouv.fr/explore/dataset/fr-en-calendrier-scolaire/ (consulté le 2026-12-27). Appuis internes : `prisma/schema.prisma`, `src/lib/domain/apps.ts`, [parcours-cibles.md](../parcours-cibles.md) (11 bis).
