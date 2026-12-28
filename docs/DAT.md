# DAT : dossier d’architecture technique

Décrit l’architecture telle qu’elle est ; les écarts connus sont dans
[DETTE-TECHNIQUE.md](DETTE-TECHNIQUE.md) et les choix datés dans [adr/](adr/). Toute modification
d’architecture met ce fichier à jour dans le même changement.

## 1. Contexte et objectifs

Gestion des factures, devis, caisse, banque, budget, inventaire et écritures d’une association
française non soumise à la TVA. Une installation sert **une** association. Utilisée par des personnes
non comptables (direction, trésorier, personne à la caisse), souvent sur téléphone.

Exigences transverses : écritures sûres (jamais modifiées), accessibilité RGAA 4.1.2, application
privée (hors des moteurs de recherche), hébergeable sur un mutualisé à petit budget, logiciel libre
(AGPL-3.0-or-later).

## 2. Vue d’ensemble

```mermaid
flowchart LR
  U[Utilisateur<br/>navigateur ou téléphone] -->|HTTPS| P[Apache / Passenger<br/>ou proxy]
  P --> A[Application SvelteKit<br/>un processus Node]
  A --> DB[(SQLite ou<br/>MySQL / MariaDB)]
  A --> F[(Fichiers :<br/>disque, S3 ou Google Drive)]
  A -->|invitations, mot de passe| M[Serveur SMTP]
  A -->|une fois par jour| G[GitHub<br/>nouvelles versions]
  A -->|une fois par mois| EN[Éducation nationale<br/>vacances scolaires]
  U -->|saisie d’adresse| GEO[Géoplateforme<br/>géocodage]
```

Un seul processus rend l’interface et porte la logique métier. Il n’y a ni file d’attente, ni tâche
planifiée, ni service annexe : ce qui est périodique (sauvegarde du jour, vérification de version) se
fait à l’occasion d’une visite.

## 3. Pile technique

| Couche        | Choix                                       | Raison                                                                        |
| ------------- | ------------------------------------------- | ----------------------------------------------------------------------------- |
| Exécution     | Node.js 24                                  | version proposée par l’hébergeur visé                                         |
| Web           | SvelteKit 3 et Svelte 5, `adapter-node`     | un processus, peu de JavaScript côté navigateur, formulaires utilisables sans |
| Langage       | TypeScript strict                           |                                                                               |
| Données       | Prisma 7.10.1, adaptateur SQLite ou MariaDB | choisi par `DATABASE_URL` ; deux clients générés d’un seul schéma             |
| Interface     | Tailwind 4, composants maison               | les éléments natifs suffisent et restent accessibles                          |
| PDF           | `pdfmake`                                   | pas de navigateur sans écran sur le serveur                                   |
| Validation    | `zod`                                       | même lecture de tous les formulaires                                          |
| Mots de passe | `scrypt` de Node                            | pas de dépendance native de plus                                              |
| Tests         | Vitest, Playwright, axe-core                | unitaire, intégration, parcours et accessibilité                              |

Ne pas passer aux préversions de Prisma 8. Peu de dépendances : voir `package.json`.

## 4. Organisation du code

| Dossier                    | Contenu                                                             |
| -------------------------- | ------------------------------------------------------------------- |
| `src/lib/domain/`          | règles pures, sans entrées-sorties, partagées serveur et navigateur |
| `src/lib/server/services/` | transactions ; seul endroit qui écrit les données métier            |
| `src/lib/server/`          | accès, sessions, PDF, exports, stockage, sauvegarde                 |
| `src/lib/components/ui/`   | composants réutilisables                                            |
| `src/routes/`              | adresses en français ; lisent le formulaire et appellent un service |
| `prisma/`                  | schéma et migrations (un jeu par base)                              |
| `tools/`                   | schéma MySQL, plan de comptes, publication et installation          |
| `tests/`                   | `unit/`, `integration/`, `e2e/`                                     |

Le code est en anglais, l’interface en français. Une page qui affiche un enregistrement ne contient
pas de formulaire : créer, modifier, supprimer ont chacun leur page et ramènent d’où l’on vient.

## 5. Données

Le schéma complet est [prisma/schema.prisma](../prisma/schema.prisma). Principes :

- les montants sont des entiers de centimes, les dates comptables des chaînes `AAAA-MM-JJ` ;
- les écritures (`JournalEntry`, `JournalLine`) ne sont jamais modifiées ni supprimées : on
  contre-passe puis on repasse ;
- un document de vente émis est immuable ; une facture s’annule par un avoir ;
- numérotation par séquences (`Sequence`) ; transactions sérialisables sur MySQL, SQLite écrivant une
  requête à la fois ; `utf8mb4_bin` pour comparer les noms comme SQLite.

### Budget et années passées

Le budget « comptable » (atterrissage) se calcule à la lecture, à partir des écritures de classes 6
et 7, du budget saisi et des années reprises. `PastAmount` garde les montants par compte des années
tenues avant l’application (fichier des écritures du cabinet) : ce ne sont pas des écritures, et
l’année en cours ne s’y reprend pas. `ActivityAccount` regroupe les comptes de ventes par activité,
`ActivityBudget` porte leur budget. `LandingAdjustment` garde le reste prévu corrigé à la main d’un poste, avec son motif. La trésorerie se calcule à partir des opérations bancaires ; les
virements entre comptes (58) sont écartés de l’historique.

### Inventaire

`Equipment` est l’objet physique, `AssetLine` une valeur à l’actif ; `AssetShare` les relie en
plusieurs à plusieurs, le montant partagé à parts égales. Une valeur ou une ligne de journal désigne
sa facture par `purchaseId`, ou par `transactionId` (un débit bancaire) pour les années sans achat
saisi.

Un **ensemble** (`Assembly`) est un simple regroupement nommé d’équipements : il ne porte ni valeur ni
journal, ses chiffres (nombre, valeur d’achat, valeur actuelle, opérations) sont la somme de ce qu’il
contient, à tous les niveaux. Il se range dans un parc, une famille ou un autre ensemble (`parentId`, trois
niveaux au plus, cycles refusés) ; ses équipements (`Equipment.assemblyId`) et ses sous-ensembles suivent son
classement (famille, parc), comme une fiche suit celui de son ensemble. Un équipement reste un équipement
visible de son côté, avec ses valeurs, son journal et ses étiquettes. La migration `assemblies` a remplacé l’ancien
`Equipment.parentId` : chaque objet qui avait des éléments est devenu un ensemble portant le nom de ses fiches
accolés (« Coque + Voile… », tronqué à 80 caractères), l’objet et ses éléments y étant tous rangés. La
restauration d’une sauvegarde insère les lignes des tables qui se désignent elles-mêmes (ensembles, payeur d’une
personne, écriture contre-passée, document dérivé) sans ce lien, puis le rétablit : une ligne peut ainsi désigner
une ligne de numéro plus grand.

Une **affectation de coût** (`CostAllocation`) met une part de dépense sur du matériel, pour le suivi seulement
(aucune écriture). Elle s'appuie sur la dépense et la catégorie de ses lignes (`purchaseId` + `categoryId`,
jamais sur un `PurchaseLine`, que `writeLines` recrée à chaque nouvelle ventilation), ou sur un débit bancaire
sans dépense (`transactionId`). Le reste à affecter est la somme des lignes de la catégorie moins les
affectations ; une nouvelle ventilation qui descendrait en dessous de ce qui est affecté est refusée.
Seules les catégories `Category.onEquipment` sont concernées (carburant, petit équipement, entretien,
réparation…) ; les immobilisations gardent le circuit `AssetLine` / `AssetShare`. La cible (`targetKind` :
matériel, ensemble, parc, famille, ou `SELECTION` : une liste libre de matériels, sans `targetId`, dont les équipements ne sont que dans les parts ; une part à 0 en retire un) est répartie une fois entre ses équipements d'alors dans
`CostAllocationShare`, puis figée : si la cible change de contenu, les montants ne bougent pas ; on les répartit de nouveau en modifiant l'affectation. Pas de double compte, au niveau de la part et non de la dépense : seules les lignes des natures `onEquipment` s'affectent (une part immobilisée reste dans `AssetLine`) ; le reste affectable est ce que ces lignes valent moins les affectations, les coûts déjà notés au journal (`EquipmentEvent.costCents`) et, pour un débit sans dépense, les valeurs rattachées (`services/allocation-room.ts`). `costReport` date un coût du début de service de ses lignes (`serviceStart`), à défaut de la facture, et le range dans l'exercice. Rattacher ensuite un coût de journal au-delà de ce reste est refusé. Une dépense annulée n'est plus comptée.

Une maintenance planifiée est une ligne de journal (`EquipmentEvent`) marquée `planned`, à une date à
venir. « Fait » la transforme en ligne ordinaire à la date réelle. La même opération prévue le même
jour sur plusieurs fiches s’affiche sur une ligne. Les opérations à faire réunissent ces maintenances
et l’échéance portée par la fiche (péremption) ; sont annoncées celles en retard ou dans les 30 jours.

Le numéro d’identification est `Equipment.reference` (`M-0001`) ; le nom est facultatif et, vide, prend ce
numéro. Le QR code porte `/m/<publicCode>` : un code aléatoire de 8 caractères (`publicCode`, créé à la
première demande d’étiquette), jamais l’identifiant. Cette page est l’une des seules **publiques**
(`requiredAccess`) : elle n’expose que nom, numéro, catégorie et état, et reçoit un `EquipmentReport`
(limité à 5 envois par 10 minutes et par adresse, champ piège, 10 signalements ouverts par matériel). Un
utilisateur ayant accès à l’inventaire est redirigé vers la fiche. Les signalements ouverts s’ajoutent au
compteur du menu Inventaire. L’adresse du QR est celle du site au moment de l’impression.

### Emprunts et temps de travail

Un `Loan` porte les conditions du prêt, `LoanDrawdown` les sommes versées, les échéances le tableau ;
[loans.ts](../src/lib/domain/loans.ts) calcule échéancier et perspective à cinq ans.

Module `temps` : `Employee` (lié ou non à un compte, solde de congés repris et sa date), `WorkContract` (dont la période des congés et les jours travaillés par semaine, 5 ou 6), `WorkDay` (prévu, fait,
absence, auteur et date de la dernière saisie), `OvertimeDeclaration` et `PayrollSheet` (compléments de paie d'un mois, et lignes de la fiche validée, figées en JSON). Les règles de la convention sont pures, dans
[worktime.ts](../src/lib/domain/worktime.ts). Les droits ne passent pas par les menus : le profil
`STAFF` n’ouvre que `/temps`, `/profil` et `/aide`, `User.timeAccess` (`''`, `BOARD`, `DIRECTOR`)
s’ajoute au profil, et le service du temps de travail vérifie chaque lecture et écriture.

Le calendrier est un seul formulaire : chaque case part avec la valeur qu’elle montrait (`was-`),
seules les cases modifiées sont écrites (`enterDays`). Le navigateur recalcule l’atterrissage avec
les mêmes règles pures que le serveur ; sans JavaScript, il se met à jour à l’enregistrement.

### Actions de l’équipe

Module `actions`. `TeamMember` est une personne à qui l’on peut confier du travail, avec des liens facultatifs vers
`User` (compte), `Employee` (contrat, donc heures) et `Person` : un bénévole peut n’avoir qu’un nom. `TeamAction` porte
l’échéance, la durée, un seul responsable et, au besoin, `eventId` et `parentId` ; `TeamActionDependency` dit quelles actions elle attend ; `TeamActionSlot` place des
minutes un jour (sans heure de début), `ReservedTime` retire des minutes à placer, `TeamActionNote` est le suivi,
`Attachment.actionId` rattache un document de départ à une action (formats bureautiques sans macro acceptés là seulement, toujours téléchargés) ; une
répétition a sa propre ligne sur le même fichier stocké.
`TeamEvent` (« Projet » à l’écran) regroupe des actions avant et après une date.

- Les règles sont pures : [actions.ts](../src/lib/domain/actions.ts) (retard, risque, répétition),
  [team-events.ts](../src/lib/domain/team-events.ts) (état d’un projet), [planning.ts](../src/lib/domain/planning.ts)
  (temps libre). Rien de calculable n’est enregistré : ni retard, ni état, ni temps libre.
- [team-board.ts](../src/lib/server/services/team-board.ts) charge toutes les actions et dit qui voit et change quoi ; les
  services revérifient chaque droit. Le temps placé ou passé n’est montré qu’au responsable, à son relais et à la
  direction ; une absence rend une journée indisponible sans jamais dire pourquoi.
- Le temps libre se lit dans `WorkDay.plannedMinutes` au moment de l’affichage. Rien n’est écrit dans le temps de travail.
- Répétition : [repetition.ts](../src/lib/domain/repetition.ts), avec les notions de la RFC 5545 : un intervalle (`repeatDays` ou
  `repeatMonths`), des jours de semaine (`repeatWeekdays`, `24` pour mardi et jeudi), un rang dans le mois (`repeatRank`, -1 pour
  le dernier) et une fin comprise (`repeatUntil`). La suivante est créée une fois celle-ci finie ; les jours à venir d’une
  répétition courte sont calculés, jamais enregistrés.
- `equipmentGroups` : parcs, ensembles et familles couverts en entier (`f3,c1`) ; à la répétition, leurs membres du moment sont
  ajoutés. Sous-actions et attentes entre actions répétées sont reprises par `repeat`.
- `rhythmDate` : échéance d’avant un report ; les suivantes comptent depuis elle.
- `lateSince` : jour prévu d’une action reportée après avoir été commencée ; elle est en retard tant qu’elle est ouverte.
  `firstEstimatedMinutes` garde l’estimation d’origine quand le temps restant change la durée.
- `dueFollows` : l’échéance vient du dernier jour placé, jusqu’à ce que quelqu’un la fixe.
- Une maintenance confiée garde sa ligne `EquipmentEvent`, avec `actionId` : l’action possède la date et le libellé, sa fin
  écrit au journal, dans la même transaction ([action-maintenance.ts](../src/lib/server/services/action-maintenance.ts)).
- Le glisser-déposer ([drag.ts](../src/lib/components/actions/drag.ts)) envoie le même formulaire que les boutons, seuls
  utilisés au clavier et sans JavaScript.
- Le résumé de la semaine ([week-summary.ts](../src/lib/server/services/week-summary.ts)) part par `/rappels/courriels` le
  lundi matin, sinon par `/rappels/soir`. `TeamMember.summaryWeek` réserve chaque envoi avant de le faire : un doute donne
  un message en moins plutôt qu’un doublon.

### Adhérents et courriels

Module `adherents` (application Contacts) et module `communication`. Les règles sont pures, dans
[members.ts](../src/lib/domain/members.ts) (période de validité, état à une date, catégories par année),
[members-import.ts](../src/lib/domain/members-import.ts) (lecture et plan d’import des trois exports OuiRésa),
[mail-address.ts](../src/lib/domain/mail-address.ts) (forme, faute de frappe, adresse partagée),
[mail-markdown.ts](../src/lib/domain/mail-markdown.ts) et [mail-template.ts](../src/lib/domain/mail-template.ts)
(Markdown restreint sans dépendance, avec échappements pour que l’éditeur visuel écrive un texte relu à l’identique ; HTML en tableaux avec styles en ligne, version texte),
[mail-editor.ts](../src/lib/components/mail-editor.ts) (éditeur visuel : lit et écrit les mêmes blocs ; `MailSender` : adresses d’expédition choisies par message),
[mail-audience.ts](../src/lib/domain/mail-audience.ts) (critères JSON).

- Répertoire (`/repertoire`, [ADR 0005](adr/0005-contacts-un-seul-repertoire.md)) : [directory-list.ts](../src/lib/server/services/directory-list.ts) réunit `Person` et `Contact` en une liste, chacun ne voyant que la partie ouverte par ses droits ; [contact-links.ts](../src/lib/server/services/contact-links.ts) relie, sépare et garde les coordonnées d’accord. [directory.ts](../src/lib/domain/directory.ts) porte les filtres et la recherche des doublons.
- `MailGroup` → `MailGroupMember` : liste de diffusion. Un membre est une personne, un contact ou une simple adresse (une seule des trois colonnes) ; l’adresse est relue au moment de choisir le public. `MailCampaign.groupIds` garde les listes choisies à côté des audiences.
- `MailAudience.criteria` : liste de critères `{ kind, has, … }` qui doivent tous être vrais ; dans un critère, les valeurs sont des alternatives. Les types viennent des titres et des achats importés, sans leur année ; les années peuvent être relatives (`current`, `previous`…). Aucune audience n’est créée par l’application. Un critère illisible rend l’audience vide, jamais plus large. L’ancien format (jusqu’à 0.1.41) est traduit à la lecture quand c’est possible.
- `Person` : identité = mots du nom triés + date de naissance (`matchKey`), jamais l’e-mail. `Subscription` (un titre par année, avec sa nature ; `category`, comme dans `TitleRule`, n’est plus écrite depuis 0.1.42 : ses anciennes valeurs ne servent qu’à traduire les audiences d’avant), `PersonOrder` (achats, pour les clients non adhérents), `TitleRule`, `Household` (foyer, `payerId`). Les champs corrigés à la main (`editedFields`) ne sont jamais écrasés par un import ; le réimport est idempotent (`dedupeKey`).
- `MailAddress` : la désinscription appartient à l’adresse (clé aléatoire de 32 caractères hexadécimaux dans le lien). Une personne qui prend l’adresse d’une autre désinscrite en hérite (`inheritUnsubscription`). `assess` repère sans service extérieur les adresses mal écrites, inventées ou partagées par au moins cinq noms ; `recheckAddresses` relance ces contrôles sur tout le registre (après chaque import, ou à la demande avec les domaines). `correctAddress` remplace une adresse dans les fiches (champ marqué corrigé à la main) et les brouillons. `nameSuggestion` signale, sans bloquer, une lettre d’écart avec le nom.
- `MailCampaign` → `MailRecipient` (une ligne par adresse, origine audience ou ajout, retrait à la main conservé au recalcul). `contentHash` détecte qu’un test est périmé.
- File d’envoi : `processQueue` traite des paquets (durée, pause entre messages, plafonds par heure et par jour réglables), relit l’adresse avant chaque message, réessaie trois fois les erreurs temporaires, passe en erreur définitive sur un refus 5xx, et met l’envoi en pause si la part d’échecs dépasse le seuil. Elle est appelée par `/rappels/courriels` (jeton) et par la page de suivi.
- Au-delà de `Organization.mailPasswordAbove` destinataires (20 par défaut, 0 : jamais), lancer ou reprendre un envoi redemande le mot de passe (`confirmSender`, qui compte les échecs comme une connexion).
- `MailSender` : `smtpPassword` (scellé, exclu des lectures par défaut) fait envoyer l’adresse depuis sa propre boîte, dont l’identifiant est l’adresse ; vide, elle passe par le compte de `Organization`. `restricted` et `MailSenderUser` disent qui peut l’utiliser, administrateurs compris ; `requireSender` le contrôle au choix de l’expéditeur, au test, au lancement et à la reprise. L’adresse est fixée au lancement (`senderId`).
- Un refus du compte ou de l’expéditeur (`senderRefused`) met l’envoi en pause et laisse le destinataire en attente : son adresse n’est pas marquée en erreur.
- Un seul serveur SMTP (celui de l’application). Aucune vérification d’adresse payante, aucune sonde SMTP.

### Fichiers

Les justificatifs, photos et images de produits sont des `Attachment` ; `isPhoto` désigne l’image
unique d’une fiche ou d’un produit. Les retirer supprime le lien seulement : le stockage n’efface
rien. Les documents du matériel ne font pas partie de l’archive destinée au comptable.

Un fichier se lit (`/pieces/[id]`) avec l’accès à l’application de la fiche qui le porte
(`attachmentPath`, dans `domain/attachment-access.ts` : dépenses, ventes, inventaire, conventions,
reçus, comptoir, exports comptables). Un fichier détaché de toute fiche n’est lisible que par les
administrateurs. Un fichier est envoyé en flux (`Storage.open`), avec sa taille. Une photo porte un `ETag`
(son empreinte) et `private, no-cache` : le navigateur la garde et redemande à chaque fois si elle a changé
(304, après le contrôle d’accès) ; un document garde `no-store`. Le hook de sécurité ne force `no-store`
que si la page n’a pas fixé elle-même `cache-control`. La page `/pieces` n’appartient à aucune application : sans ce contrôle, tout compte
connecté aurait lu n’importe quelle pièce à partir de son numéro.

### Manuel utilisateur

Le manuel affiché sous `/aide` est du contenu versionné avec le code
([manual.ts](../src/lib/domain/manual.ts), questions fréquentes dans
[help.ts](../src/lib/domain/help.ts)) : il suit la version installée, sans base ni éditeur. Un lien
vers une page n’est montré qu’à qui peut l’ouvrir ; un test vérifie que chaque lien désigne une page.

### Sur téléphone

[manifest.webmanifest](../static/manifest.webmanifest) et les icônes de `static/app-icons`
([build-icons.mjs](../tools/build-icons.mjs)) permettent d’installer l’application sur l’écran
d’accueil ; `apple-touch-icon` et `apple-mobile-web-app-title` servent à l’iPhone. Ces fichiers sont
publics et ne contiennent rien de l’association. **Pas de service worker** : aucune donnée comptable
n’est gardée sur le téléphone, et il n’y a pas de mode hors ligne.

Sources : [critères d’installation](https://web.dev/articles/install-criteria),
[icône adaptative](https://web.dev/articles/maskable-icon),
[icône et nom sur iPhone](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/ConfiguringWebApplications/ConfiguringWebApplications.html)
(document d’archive d’Apple).

## 6. Flux principaux

**Écriture.** Formulaire → action de la route (`parse`) → service (transaction, écritures) →
redirection avec message. Le navigateur sans JavaScript suit le même chemin.

**Sauvegarde.** À la première visite après 24 heures, les lignes de la base sont écrites en JSON,
chiffrées, gardées (30) et envoyées au stockage extérieur. Une sauvegarde passe ainsi de SQLite à
MySQL et inversement. Détail dans [DEX.md](DEX.md#sauvegarde-et-restauration).

**Rapprochement des encaissements.** Les crédits du relevé (remises carte et chèques, virements,
chèques-vacances) sont rapprochés des paiements importés de l'outil de vente et de ceux du comptoir par une
règle pure (`src/lib/domain/payment-matching.ts`) : rapprochement automatique quand le groupe est certain ou le
plus probable aux niveaux stricts, propositions à valider sinon (« À choisir », grappes de deux remises, écart
d'au plus 1 €), lues ensemble par `joint-matching.ts` pour qu'un paiement n'aille qu'à une remise. Le lien est porté par `SalesPayment.transactionId` et `linkSource`, ou par `BankMatch` (comptoir,
seconde remise d'une grappe par `groupedWithId`) ; seul un écart validé passe une écriture (658 / 758), et les
décisions manuelles restent au journal d'activité. Mécanisme et mesures dans
[controle-encaissements.md](controle-encaissements.md#le-mécanisme-en-bref-état-au-2026-12-26).

**Compteurs du menu.** La page les reçoit avec ses données, donc à jour après une action de la
personne. Pour les actions des autres, le navigateur relit `/compteurs` toutes les 30 secondes quand
l’onglet est visible, au retour sur l’onglet et à chaque changement de page. Ni websocket ni flux
permanent : voir [adr/0004](adr/0004-compteurs-du-menu.md). Le serveur les garde 10 secondes en
mémoire et les oublie après toute écriture.

## 7. Sécurité

### Accès

Il n’y a plus de rôle enregistré : chaque personne a un niveau par application (`User.access`,
chaîne `application:niveau,…`) parmi Complet (`write`), Saisie limitée (`limited`), Lecture seule
(`read`) et Aucun (`none`). Les dix applications et Administration sont définies dans
`src/lib/domain/apps.ts` (chemins possédés, onglets). L’administration (`administration:write`) ouvre les
réglages. L’estimation des coûts d’un devis (`canEstimateCosts`) demande le niveau Complet sur Ventes ;
les coûts horaires du personnel arrivent alors dans le navigateur, la page qui les liste restant
réservée aux administrateurs. Changer d’adresse e-mail demande le mot de passe, l’adresse recevant les liens de
réinitialisation.

Les « rôles » de l’interface (Accueil, Direction, Salarié, Cabinet…) sont des modèles qui préremplissent
le tableau (`accessTemplates`), cumulables : le niveau le plus haut l’emporte. La Saisie limitée n’existe
que sur les applications qui la décrivent (`limited`) ; `limitedAllows` dresse la liste des écritures
permises (vente en caisse, brouillon de dépense, heures, fiches d’inventaire à compléter…). Le point
d’entrée (`src/hooks.server.ts`) refuse une adresse d’une application fermée et toute écriture non
permise par le niveau ; l’accueil, les compteurs et la recherche masquent ce qui est fermé.

Les anciennes colonnes `role`, `permissions` et `timeAccess` restent en base : un compte sans `access`
est converti à sa première session (`legacyAccess`, une application prend le niveau le plus bas de ses
anciens domaines). Elles seront supprimées une fois tous les comptes convertis.

### Connexion et en-têtes

- Les échecs sont comptés dans une fenêtre de 15 minutes, par compte et adresse du visiteur (cinq échecs
  bloquent ce couple 15 minutes), par adresse seule (30 échecs, tous comptes confondus) et par compte
  seul (50 échecs, pour une tentative répartie sur plusieurs adresses). Quelqu’un qui connaît une
  adresse e-mail ne peut donc plus bloquer son propriétaire depuis une autre adresse. Les compteurs sont
  enregistrés en base (`LoginAttempt`, clés hachées) et la tentative est réservée avant la vérification du mot de
  passe, pour que des essais simultanés soient comptés.
- L’adresse du visiteur vient de `getClientAddress` ; vide ou locale (`127.x`, `::1`), elle est ignorée et
  seul le compte est compté (cinq échecs, comme avant). Derrière un proxy, définir `ADDRESS_HEADER`
  (et `XFF_DEPTH`) pour l’adaptateur Node, faute de quoi tous les visiteurs ont l’adresse du proxy.
  À vérifier sur l’hébergement : ce que Passenger transmet n’a pas été constaté.
- Une tentative dure autant qu’un compte existe ou non (un hachage factice est vérifié sinon).
- Les liens envoyés par e-mail sont construits depuis `ORIGIN` : sans lui, l’adaptateur croit
  l’en-tête `Host`. `ORIGIN` est obligatoire sur un serveur.
- `no-store`, `noindex`, `X-Frame-Options: SAMEORIGIN (l’application peut afficher ses propres pièces dans un cadre, aucun autre site ne le peut)`, `nosniff`, et `Strict-Transport-Security` en HTTPS.
- Sauvegardes et mots de passe SMTP (compte général et adresses d’expédition) chiffrés avec `BACKUP_PASSPHRASE`.
- Une session dure 12 heures au plus et se termine après 4 heures sans usage (`Session.lastSeenAt`, écrit au
  plus toutes les 5 minutes). La demande de compteurs d’un onglet resté ouvert n’est pas un usage. Les
  sessions et liens périmés sont supprimés à la connexion suivante. Aucune session n’existe avant la
  connexion : le jeton est tiré à la connexion, il n’y a donc pas de fixation de session.
- Le jeton de la tâche planifiée (`PushConfig.cronToken`) est gardé sous la forme `v2:<empreinte>:<scellé>` :
  l’empreinte permet de contrôler un appel sans la phrase de chiffrement (son absence est la première cause d’échec
  des sauvegardes, et l’appel du soir doit pouvoir le dire), la copie scellée sert à l’afficher. Il ne se
  présente que dans l’en-tête `Authorization`, jamais dans l’adresse.

### Surveillance

- La sauvegarde du jour se fait à la première visite, ou par l’appel quotidien de l’hébergement
  (`/rappels/soir`) si personne ne vient. Un échec d’une sauvegarde automatique est écrit dans
  `etat.json` et signalé par e-mail à chaque administrateur actif (au plus une fois par 24 heures, sans
  aucune valeur secrète dans le message). Limite : le mot de passe SMTP est scellé avec la même phrase, donc si l’échec vient de son absence et que le serveur SMTP exige un mot de passe, l’e-mail ne peut pas partir (le réglage et l’appel du soir le montrent encore). Le même appel prévient quand aucune sauvegarde n’a réussi depuis
  36 heures. Sans e-mail configuré, seuls les réglages le montrent.
- Sur S3 ou Drive, chaque sauvegarde envoyée au stockage est suivie de la suppression des copies au-delà
  des 30 plus récentes (`pruneRemoteBackups`), comme sur le disque. Sur S3 la copie est effacée ; sur Drive elle
  est mise à la corbeille (30 jours avant effacement). Une copie se reconnaît à son nom (`.bak`) et à sa date, et
  un fichier que pointe une fiche n’en est jamais une, quel que soit son nom. Un refus du stockage est journalisé
  et ne fait pas échouer la sauvegarde. Avant ce changement, rien ne les effaçait : les anciennes copies sont
  supprimées à la prochaine sauvegarde.
- « Contrôler les fichiers » (`/reglages/controles/fichiers`, `services/files-check.ts`) compare le stockage
  (`Storage.list`) avec les fiches : fichiers perdus, orphelins, contenu différent de l’empreinte `sha256`.
  Sur le disque tous les contenus sont relus ; sur S3 ou Drive, 50 au hasard. Les sauvegardes envoyées au même
  stockage (`.bak`) ne comptent pas comme orphelines. Les orphelins du disque peuvent être déplacés dans
  `orphans/` (jamais effacés, ceux de moins d’une heure restent). Le listage Drive n’a été essayé que sur des
  réponses simulées.
- Les compteurs du menu viennent du layout à chaque navigation ; une page laissée ouverte les redemande
  toutes les 60 secondes et au retour sur l’onglet. Celui de la caisse se compte sans relire le livre
  (`cashTodoCount`).

### Appels vers l’extérieur

Depuis le navigateur : les suggestions d’adresse de la Géoplateforme
(https://data.geopf.fr/geocodage,
[fiche du service](https://www.data.gouv.fr/dataservices/api-geoplateforme-geocodage)), sans clé,
50 requêtes par seconde et par IP, Licence Ouverte 2.0. Ce qui est tapé dans un champ d’adresse lui est
envoyé ; les champs restent saisissables à la main. Depuis le serveur : SMTP, stockage choisi, GitHub
(versions, désactivable par `UPDATE_CHECK=off`), et le calendrier scolaire de data.education.gouv.fr (sans clé, Licence
Ouverte 2.0, une fois par mois, `SCHOOL_CALENDAR_URL`), gardé en base : aucune page ne l’attend.

## 8. Accessibilité

Voir [accessibility.md](accessibility.md). Sous 640 px, les lignes d’un tableau s’empilent en cartes
dont chaque valeur porte le nom de sa colonne.

## 9. Environnements

| Environnement     | Base            | Comment                                              |
| ----------------- | --------------- | ---------------------------------------------------- |
| Développement     | MariaDB         | `docker compose up` (application 8080, e-mails 8025) |
| Sans Docker       | SQLite          | `npm run dev`                                        |
| Essai d’hébergeur | MariaDB         | `docker compose -f docker-compose.o2switch.yml up`   |
| Production        | MySQL / MariaDB | o2switch (Passenger), version publiée et signée      |

## 10. Contrôle des données

`src/lib/domain/integrity.ts` exécute des contrôles en lecture seule : écritures déséquilibrées ou
hors exercice, contre-passations inexactes, soldes fournisseurs et clients contredisant l’état payé,
totaux de vente différents de leurs lignes, écritures sans source, comptes absents du plan, trous de
numérotation, rapprochements sur des documents impayés. Résultat dans Réglages > Contrôles, et une
carte sur l’accueil en cas d’erreur.

Le rapport envoyé au mainteneur ne contient que des codes de contrôle, des nombres et des identifiants
techniques (jamais un nom, un libellé ni un montant), la version, le type de base et la version de
Node. Il n’est envoyé que sur clic d’un administrateur après aperçu, à `MAINTAINER_EMAIL`, par la
messagerie de l’association ; sinon il se télécharge.
