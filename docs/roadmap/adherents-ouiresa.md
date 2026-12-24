# Adhérents : import OuiRésa, catégories, cotisation et licence

**Statut : En développement (2026-12-24), questions tranchées par le propriétaire (section 8) ; construit en 0.1.38, en revue.** Préalable de
[communication-courriels.md](communication-courriels.md) (le public d'un envoi vient d'ici). Recoupe : Adhésions
(application existante : cotisations saisies à la main, reçus fiscaux), [Ventes externes](../journeys.md) (import
OuiRésa des commandes et paiements), Partenaires (contacts comptables).
Maquette : [adherents.html](../maquettes/adherents.html).

## 1. En bref

Aujourd'hui **tous les clients, adhésions et licences vivent dans OuiRésa** ; l'application ne connaît que des
_contacts_ comptables (un nom, une adresse) et des cotisations saisies à la main. Pour écrire aux adhérents, savoir
qui est à jour et suivre les renouvellements, il faut une vraie fiche **personne** dans l'application, alimentée par
**les exports OuiRésa** (liste des clients, titres achetés, commandes), sans ressaisie.

Proposé, dans l'onglet **Adhésions > Adhérents** :

1. **Un import OuiRésa en trois fichiers** (clients, cotisations et licences achetées, commandes), qui commence par un **contrôle**
   sans rien écrire (comme `cnr-contacts` avec son fichier de contrôle), puis s'applique. Un second import de la même
   saison met à jour sans doublon.
2. **Trois catégories de membres** : _adhérent navigant à l'année_, _adhérent navigant saisonnier_, _bienfaiteur·rice_
   (marque posée à la main), plus les structures (école, entreprise, mairie…) et les **clients non adhérents** (location,
   sortie collective), listés **par année**. Elles découlent des titres achetés, par des **règles modifiables**.
   Les personnes **créées à la main** dans l'application comptent exactement comme celles de l'import.
3. **Deux états distincts pour chaque personne** : **cotisation à jour** et **licence à jour**, avec la date de fin.
4. **Une règle de validité configurable**, séparément pour la cotisation et la licence : par défaut du 1er janvier au
   **31 décembre** de l'année du titre (règle de ce centre nautique), modifiable pour une autre association (saison
   de septembre à août, par exemple).

L'état « à jour » n'est **jamais stocké** : il se calcule à une date donnée (aujourd'hui, ou celle qu'on choisit) à
partir des titres et de la règle. Changer la règle ou la date recalcule tout, sans réimport.

## 2. Besoin

- Importer **à partir des exports OuiRésa**, sans autre saisie ; les réimporter chaque saison ou chaque mois.
- Pour chaque client : sa **catégorie** (navigant à l'année, navigant saisonnier, bienfaiteur·rice), savoir s'il est
  **à jour de sa cotisation** et **de sa licence**.
- **Cotisation et licence valables jusqu'au 31/12** de chaque année : règle du centre, **à pouvoir configurer**.
- Retrouver ces informations pour les envois de courriels (public), les relances de renouvellement et un suivi du
  nombre d'adhérents.

Hors périmètre : encaisser ou facturer des cotisations (OuiRésa le fait ; la comptabilité vient déjà de
l'import des ventes) ; envoyer les licences à la fédération ; l'espace personnel d'un adhérent.

## 3. Ce que contiennent les exports OuiRésa

Constaté sur les exports réels (en-têtes et vocabulaire seulement ; aucune donnée personnelle dans ce dépôt) :

| Export                                                                                      | Colonnes utiles                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Liste des clients** (Clients > Liste des clients)                                         | Type (personne physique ou morale), Type pers. morale, Raison sociale, Nom, Prénom, Date de naissance (`aaaa-mm-jj`), Email, Mobile, Téléphone, adresse, Ville, Pays, N° passeport voile, Note                                      |
| **Titres achetés** (Clients > Cotisations > Licences achetées ; fichier appelé `cotisants`) | Date (d'achat, avec l'heure), Nom (nom et prénom en une colonne), Email, Date naissance (`jj/mm/aaaa`), **Année**, **Type**, **Titre**, Numéro, Montant, Payeur, Réf. commande, Réf. factures                                       |
| **Commandes** (Commandes > Exporter ; le fichier de l'import des ventes)                    | Référence commande, **Date de commande**, **client** (Nom, Prénom, Date de naissance, Email, adresse), **participant** (Nom, Prénom, Date de naissance, Email), Nom et Type du produit, dates de début et de fin du produit, totaux |

Une ligne de « titres achetés » = **une personne, une année, un titre**. Les valeurs vues aujourd'hui :

| Type                        | Titre                         | Sens proposé                        |
| --------------------------- | ----------------------------- | ----------------------------------- |
| Cotisation club             | Carte membre annuelle _année_ | Cotisation, **navigant à l'année**  |
| Cotisation club             | Carte membre estival _année_  | Cotisation, **navigant saisonnier** |
| Passeport Voile - FFV       | Passeport voile               | **Licence** (forme temporaire)      |
| Licence Club FFVoile Jeune  | Licence FFV - 18 ans          | **Licence**                         |
| Licence Club FFVoile Adulte | Licence FFV + 18 ans          | **Licence**                         |

Constats qui pèsent sur la conception :

- **Les commandes donnent l'année et les participants.** Chaque ligne de commande porte le **client** (celui qui paie)
  et le **participant** (celui qui pratique), chacun avec son nom, sa date de naissance et son e-mail ; sur l'export
  observé, plus de 99 % des clients des commandes se retrouvent dans la liste des clients par nom et date de
  naissance, et **près de la moitié des lignes concernent un participant différent du client** (un parent qui paie
  pour son enfant). Le fichier observé ne couvre que **2026** : il faut exporter aussi les commandes de **2025 et 2024** (décidé),
  puis celles de chaque année.
- **La liste des clients n'a aucune date** (ni création, ni dernière commande) : l'année d'un client ne s'obtient que
  par ses commandes, et la date d'achat d'un titre par le fichier des titres (adhérents seulement).

- **Pas de « bienfaiteur·rice » dans les exports** : aucun titre ne porte ce nom. Où est-ce enregistré (un produit
  OuiRésa, un montant, une note, un don) ? Réglé : c'est une marque manuelle (section 9).
- **Pas d'identifiant client** dans les titres achetés. On relie une ligne à un client par **nom et date de
  naissance** (sur l'export actuel, plus de 99 % des lignes se relient ainsi ; les autres vont dans la liste « à
  vérifier »), avec l'**e-mail** en repli. L'e-mail seul ne suffit pas : **un couple ou une fratrie partage souvent
  la même adresse** (c'est pourquoi `cnr-contacts` fusionne par e-mail et y perd des personnes).
- **Le payeur n'est pas l'adhérent** : le plus souvent un parent paie pour un enfant. Le titre appartient à la
  personne nommée, pas au payeur.
- **Adresses inutilisables** : valeurs de remplissage (`test@…`, une même adresse partagée par des personnes sans
  lien) ; `cnr-contacts` en tient une liste que l'on reprend (réglable).
- **Encodage** Windows-1252, séparateur `;`, ligne « Total » éventuelle : mêmes précautions que l'import des ventes.

## 4. Proposition fonctionnelle

### 4.1 Où : Adhésions > Adhérents

La maquette de la plateforme prévoyait déjà un onglet « Adhérents » dans Adhésions. Il devient le lieu de ce sujet :

| Onglet / page               | Contenu                                                                                                                                                            |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Adhérents** (liste)       | Compteurs (à jour, par catégorie, cotisation expirée, sans licence), filtres, tableau : nom, catégorie, cotisation, licence, adresse e-mail.                       |
| **Fiche d'une personne**    | Coordonnées, catégories, états avec dates de fin, historique des titres par année avec la période de validité calculée. Ne contient aucun champ (règle du projet). |
| **Importer depuis OuiRésa** | Deux fichiers, explications d'export, contrôle, confirmation.                                                                                                      |
| Cotisations, Reçus fiscaux  | Inchangés.                                                                                                                                                         |

Réglages (Administration > Adhésions) : **titres reconnus** et **validité** (4.4). Droits : Complet = tout ;
Saisie limitée = ajouter et corriger, sans supprimer ni importer ; Lecture = consulter.

### 4.2 Les catégories

L'application est **générique** : les noms de titres et de catégories ci-dessous sont ceux du **préréglage OuiRésa**
de ce centre nautique, modifiables. Aucune règle propre à une association n'est écrite dans le code.

| Catégorie                              | Vient de                                                                                                                                          |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Adhérent navigant à l'année**        | Un titre de cotisation « annuelle » (règle de classement).                                                                                        |
| **Adhérent navigant saisonnier**       | Un titre de cotisation « estivale » (règle de classement).                                                                                        |
| **Bienfaiteur·rice**                   | **Marque posée à la main** sur la fiche (décidé) : en général une personne qui prend une cotisation annuelle sans pratiquer.                      |
| Structure (école, entreprise, mairie…) | « Type pers. morale » de la liste des clients.                                                                                                    |
| **Client non adhérent**                | Une personne qui a **acheté** (location, sortie collective… qui ne demandent pas d'adhérer) **sans titre de cotisation** pour l'année considérée. |

Règles :

- Une personne peut cumuler : **bienfaiteur·rice et navigant** sont compatibles ; **annuel et saisonnier la même
  année** ne le sont pas : l'annuel l'emporte (à confirmer, Q1).
- **Tout se juge pour une année** (celle des titres), en plus d'une situation à une date : on peut donc demander
  « adhérents à l'année **2025** », « non adhérents **2026** », « adhérents 2025 qui n'ont pas renouvelé en 2026 »
  sans réfléchir à la date du jour. Sans année choisie, on prend l'année de la date de situation (aujourd'hui).
- Un **client non adhérent** d'une année vient des **commandes** de cette année : le fichier des clients ne porte
  pas de date d'achat. On relie donc la personne aux ventes déjà importées (voir 4.7). Les années disponibles sont
  celles dont les commandes ont été importées ; pour avoir « non adhérents 2025 », il faut avoir importé les
  commandes 2025 (on remonte à 2024, puis chaque année). Les **listes « non adhérents 2025, 2026, 2027… »** se retrouvent, une par année disponible, dans
  les audiences prédéfinies.
- Les **règles de classement** sont une table modifiable : _Type et titre contient… → nature (cotisation, licence,
  autre) → catégorie_. Elle est pré-remplie pour OuiRésa avec le tableau de la section 3. Un **titre inconnu** à
  l'import n'est jamais ignoré : le contrôle l'affiche dans « À classer » et demande de le ranger avant d'appliquer.
  Une autre association (autre outil) écrit ses propres règles.

### 4.3 Les deux états : cotisation et licence

Pour une date (aujourd'hui par défaut), chaque personne a :

| État        | Quand                                                                                            | Affichage                       |
| ----------- | ------------------------------------------------------------------------------------------------ | ------------------------------- |
| **À jour**  | Un titre de ce genre est valable à la date                                                       | « À jour jusqu'au 31/12/2026 »  |
| **À venir** | Un titre est acheté pour une période qui n'a pas commencé (vente de décembre pour l'an prochain) | « Valable dès le 01/01/2027 »   |
| **Expiré**  | Il y a eu un titre, plus aucun n'est valable                                                     | « Expiré depuis le 31/12/2025 » |
| **Aucun**   | Jamais de titre de ce genre                                                                      | « Aucune cotisation »           |

**Cotisation** et **licence** sont deux calculs séparés (une personne peut avoir l'une sans l'autre). L'absence de
licence n'est une anomalie que pour un **navigant** ; un bienfaiteur n'en a pas besoin : les listes de relance
(« navigants sans licence ») le tiennent en compte. Le **type** de licence reste visible (passeport voile, licence
jeune, licence adulte).

### 4.4 La règle de validité (configurable)

Dans Administration > Adhésions > **Validité**, deux blocs identiques, **Cotisation** et **Licence** :

- _La période commence le_ **jour / mois** _de l'année du titre_ (par défaut 1er janvier) ;
- _Elle se termine le_ **jour / mois** _de_ **l'année du titre | l'année suivante** (par défaut 31 décembre,
  l'année du titre) ;
- une phrase d'exemple se met à jour : « Une carte de l'année 2026 est valable du 01/01/2026 au 31/12/2026 » ;
- _(Option)_ **délai de grâce** en jours après la fin, pour ne pas afficher « expiré » le 1er janvier à un adhérent
  qui renouvelle la semaine suivante ; 0 par défaut (Q2).

L'**année du titre** est la colonne « Année » d'OuiRésa (à défaut, l'année de la date d'achat). Ainsi une carte 2027
vendue en décembre 2026 est « à venir » jusqu'au 1er janvier. Une association dont la saison court de septembre à
août règle « commence le 01/09 de l'année du titre, finit le 31/08 de l'année suivante ». Les durées « N mois après
l'achat » ne sont pas prévues : aucune association utilisatrice ne les demande aujourd'hui.

### 4.5 Importer

1. **Adhérents > Importer depuis OuiRésa** : rappel des chemins d'export, **trois champs fichier** (clients, titres
   achetés, commandes), tout au même endroit ; un fichier peut être donné seul (les titres sans les clients, par
   exemple ; les commandes d'une autre année, plus tard).
2. **Contrôle**, sans rien écrire : nombre de personnes nouvelles, mises à jour, inchangées ; titres nouveaux ;
   répartition par catégorie ; et trois listes à lire :
   - **À classer** : titres non reconnus (avec un choix de classement sur place) ;
   - **À vérifier** : adresse manquante, invalide ou de remplissage, adresse partagée, titre sans client relié,
     deux clients de même nom et même date de naissance, personne sans date de naissance ;
   - **Exclus** : lignes ignorées et pourquoi (ligne « Total », vide).
3. **Appliquer** (bouton unique) : écrit les personnes et les titres, enregistre le lot (`ImportBatch`) pour refuser un
   second import identique, journalise.
4. **Idempotent** : une personne est retrouvée par sa clé (nom normalisé + date de naissance, e-mail en repli) ; un
   titre par son numéro, à défaut par (personne, année, type, titre). Ce qui a été **corrigé à la main** sur une fiche
   n'est jamais écrasé par un import (comme `SalesLine.modified`). Une personne absente du nouvel export n'est ni
   supprimée ni modifiée : elle n'obtient simplement pas de nouveau titre.
   **Un import ne touche jamais aux préférences de communication** : désinscription, adresse écartée ou en erreur
   vivent dans le module de courriels (`MailAddress`) et ne sont ni lues, ni écrites, ni effacées par l'import. Si l'import
   change l'adresse d'une personne désinscrite, la **nouvelle adresse reste écartée** (voir la fiche des courriels,
   4.5) ; seul le personnel peut la réinscrire, avec une raison.
5. Les colonnes obligatoires sont contrôlées : si OuiRésa change son format, l'import **refuse** en nommant les
   colonnes manquantes, plutôt que de tout ranger « sans catégorie ».

L'import est un **connecteur** de plus, comme celui des ventes (`src/lib/domain/connectors/`) : le format est écrit
pour OuiRésa, et un **format standard** (deux CSV, colonnes documentées) permet à une autre association d'importer
depuis son outil. Le dépôt reste générique. **Les trois sources donnent les mêmes objets** (personne, titre) et sont
traitées pareillement partout : liste, états, audiences, courriels. Une personne importée d'OuiRésa, du format
standard ou **créée à la main dans l'application** compte donc de la même façon et peut recevoir les mêmes courriels
(`Person.source` ne sert qu'à l'afficher).

### 4.6 Saisie et correction à la main

Ajouter une personne **qui n'existe pas dans OuiRésa** (adhérent inscrit au guichet, bénévole, bienfaiteur·rice),
corriger une fiche, enregistrer un titre (cotisation payée hors OuiRésa : on choisit la catégorie), poser ou retirer
la marque **bienfaiteur·rice**, noter. Chaque geste a sa page. Une personne créée ainsi est **traitée comme les
autres** : même liste, mêmes états, mêmes audiences, mêmes courriels. Si l'adresse e-mail manque, elle est signalée
(« sans adresse »), jamais ignorée. Un réimport OuiRésa qui retrouve la même personne (nom et date de naissance) ne
crée pas de doublon : il complète la fiche existante, sans écraser ses champs corrigés.

Une cotisation déjà saisie par **Adhésions > Cotisations** (écriture comptable) compte comme un titre de cotisation :
la personne se relie au contact ; la catégorie se choisit dans le formulaire (Q3).

### 4.7 Clients non adhérents, participants et années

Beaucoup de clients n'adhèrent pas (location, sortie en voilier collective). Ils sont dans la liste des clients, donc
**importés comme personnes**. L'année d'un achat vient du **fichier des commandes** (3e fichier de l'import), jamais
de la liste des clients, qui n'a pas de date.

- **Qui est « non adhérent N » ?** La personne qui **pratique**, c'est-à-dire le **participant** d'une commande de
  l'année N (à défaut de participant, le client), qui n'a **aucune cotisation pour N**. Un parent qui paie un stage à
  son enfant adhérent n'est donc pas un « non adhérent » ; un enfant qui loue sans adhérer en est un.
- **Qui reçoit le courriel ?** La personne a **sa propre adresse** si elle en a une ; sinon l'adresse du **client qui a
  payé** (le parent). C'est l'adresse qui compte à l'envoi (voir la fiche des courriels, 4.6).
- **Les participants sont importés comme personnes**, même s'ils ne sont pas dans la liste des clients (un enfant),
  reliés à leur payeur. Jonction par nom et date de naissance, comme pour les titres ; sans date de naissance, la
  ligne va dans « À vérifier ».
- Un client sans commande dans les années importées est « client sans achat connu » et n'entre dans aucune liste
  « non adhérents N ». **Les années disponibles sont celles dont les commandes ont été importées** : exporter les
  commandes de **2025 et 2024**, puis de chaque année, pour avoir « non adhérents 2025 ». Sur les exports actuels, plus
  de la moitié des clients de la liste n'ont aucune commande en 2026.

## 5. Proposition technique

### 5.1 Modèle de données

Tables nouvelles (une migration par base, `db-migration`). Identifiants en anglais, interface en français.

| Table                    | Contenu                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Person`                 | `kind` (INDIVIDUAL, ORGANISATION), `organisationType`, `lastName`, `firstName`, `birthDate` (`aaaa-mm-jj`, vide possible), `email`, `mobile`, `phone`, adresse, `country`, `passportNumber`, `note`, `benefactor` (marque manuelle, avec année ou sans fin), `matchKey` (nom normalisé + naissance, unique), `payerId?` (le client qui paie pour un participant sans adresse propre), `contactId?` (relie au contact comptable), `source` (OUIRESA, STANDARD, MANUAL), `active`, `editedFields` (champs corrigés à la main). |
| `Subscription`           | Un titre : `personId`, `year`, `sourceType`, `sourceTitle` (tels que lus), `nature` (MEMBERSHIP, LICENCE, OTHER) et `category` **résolus à l'import et gardés**, `purchasedAt`, `number`, `amountCents`, `payer`, `externalOrder`, `batchId`, `manual` (saisi à la main).                                                                                                                                                                                                                                                    |
| `SubscriptionRule`       | Règle de classement : motif sur Type et Titre → nature, catégorie, libellé ; ordre. Pré-remplie par le connecteur.                                                                                                                                                                                                                                                                                                                                                                                                           |
| `Organization`           | `membershipStart`, `membershipEnd`, `membershipEndNextYear`, `licenceStart`, `licenceEnd`, `licenceEndNextYear`, `graceDays` (réglages de validité) ; liste des adresses de remplissage.                                                                                                                                                                                                                                                                                                                                     |
| `ImportBatch` (existant) | Étendu par un `kind` (ventes, adhérents) pour réutiliser l'anti-doublon.                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

`nature` et `category` sont **copiés** dans `Subscription` à l'import (avec la règle utilisée) afin qu'un changement
ultérieur d'une règle ne réécrive pas l'histoire en silence ; un bouton **« Reclasser d'après les règles »** le
fait volontairement, après aperçu.

### 5.2 Domaine pur (testé à fond)

Dans `src/lib/domain/members.ts`, sans E/S, avec tests unitaires nombreux (le cœur du risque) :

- `period(year, rule)` → début et fin ;
- `standing(subscriptions, nature, date, rule)` → `{ state, from, until }` ;
- `categoriesAt(person, date, rules)` → catégories ;
- `matchKey(lastName, firstName, birthDate)` et la normalisation des noms (accents, casse, tirets, prénoms
  composés) ;
- le **convertisseur OuiRésa** : lecture Windows-1252, colonnes obligatoires, jonction clients/titres, anomalies ;
- cas de test : 31/12 inclus, 1er janvier, carte de l'an prochain vendue en décembre, saison septembre-août, année
  bissextile, titre inconnu, deux personnes même adresse, parent payeur.

Les services (`services/members.ts`, `member-import.ts`) sont les seuls à écrire. L'état d'une liste (des milliers de
lignes) se calcule en mémoire d'après les titres déjà lus : pas de requête par personne.

### 5.3 Données personnelles

On traite des **noms, dates de naissance et adresses de mineurs** : à décider et écrire dès le départ.

- Minimiser : la date de naissance sert à la jonction et à la catégorie d'âge de la licence ; elle n'apparaît pas dans
  les listes ni les exports par défaut.
- L'adresse e-mail d'un mineur est celle du parent : les messages s'adressent à « Bonjour, » (ou au nom du titulaire
  seulement si l'on est sûr).
- **Conservation** : une personne sans titre depuis N années (3 par défaut, réglable) est proposée à la purge (jamais
  automatique) ; les écritures comptables ne sont pas touchées.
- Accès : application Adhésions (niveaux) ; les fichiers importés ne sont **pas conservés** (seul le lot l'est).
- À inscrire au registre des traitements de l'association.

### 5.4 Ce que cela change dans l'existant

- `apps.ts` : l'onglet Adhérents d'Adhésions (`/adhesions`, route nouvelle) ; réglages dans Administration.
- Les **contacts** gardent leur rôle comptable ; une personne se relie à un contact par nom (lien proposé, jamais
  imposé) pour retrouver ses factures.
- `ImportBatch`, `connectors/` : étendus.
- Manuel `/aide`, `journeys.md`, `DAT.md`, e2e.

## 6. Découpage en lots

| Lot | Contenu                                                                                                                                                                                                         | Risque                                                         |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| M1  | **Domaine et réglages** : validité configurable, règles de classement, calcul des états et des catégories, tests ; page de réglages.                                                                            | faible, mais tests précis                                      |
| M2  | **Import OuiRésa** (clients, titres, commandes et participants) : connecteur, contrôle, « À classer », « À vérifier », application idempotente, lot anti-doublon. Format standard.                              | **élevé : qualité des exports, homonymes, adresses partagées** |
| M3  | **Liste et fiche des adhérents** : compteurs, filtres (dont **année**), historique, saisie d'une personne à la main, marque bienfaiteur·rice, clients non adhérents par année (lien aux commandes), export CSV. | moyen                                                          |
| M4  | **Cotisations saisies à la main** reliées aux personnes ; purge proposée ; finition. Pas de relance automatique (non demandée) : les besoins de relance passent par des **filtres** d'audience.                 | faible                                                         |

M1 à M3 suffisent pour que [le module de courriels](communication-courriels.md) lise ses publics ; M4 peut suivre.

## 7. Risques et points d'attention

- **Jonction imparfaite** (nom, date de naissance) : mal écrit dans un export et pas dans l'autre. Atténuation :
  « À vérifier » sans écriture silencieuse, repli par e-mail, correction manuelle conservée.
- **Homonymes** et **fratries à la même adresse** : la clé est nom + naissance, jamais l'e-mail seul.
- **Règle de validité mal comprise** : l'écran la dit en phrase et montre un exemple ; l'état d'une personne montre
  toujours la date de fin sur laquelle il s'appuie.
- **Format d'export qui change** : colonnes contrôlées, refus explicite.
- **Doublons de vérité** avec OuiRésa : OuiRésa reste la source ; l'application n'écrit jamais dedans. Les corrections
  à la main sont donc locales et signalées ; la fiche dit « corrigé à la main ».
- **Mineurs** : voir 5.3.
- **Coexistence avec cnr-contacts** : même source, deux sorties tant que Brevo existe ; à arrêter une fois les
  courriels en service.

## 8. Questions ouvertes

Réponses du propriétaire du 2026-12-24 :

1. **Annuel et saisonnier la même année** : tout se juge **par année** ; les deux catégories peuvent coexister
   pour des années différentes, et pour une même année l'annuel l'emporte.
2. **Délai de grâce** : réglable, **0 par défaut**.
3. **Catégorie d'une cotisation saisie à la main** : **choisie à la main** dans le formulaire (aucune par défaut).
4. **Personnes morales** : traitées comme des clients (structures), avec **leurs dirigeants** comme personnes à
   contacter ; réglable (une structure peut être comptée comme adhérente).
5. **Durée avant la purge** : à garder pour plus tard (pas de purge dans ce périmètre).
6. **Rappel d'import** : pas besoin.
7. **Commandes** : 2025 et 2024, puis chaque année.
8. **Foyer** : oui, on peut **regrouper des personnes en foyer** (fiche « Foyer de… », liste des membres).

## 9. Décisions

2026-12-24 (demande du propriétaire) : les clients, adhésions et licences **viennent d'OuiRésa**, il faut les importer
depuis ses exports ; catégories _adhérent navigant à l'année_, _adhérent navigant saisonnier_, _bienfaiteur·rice_ ;
savoir si chaque client est **à jour de cotisation** et **de licence** ; cotisation et licence valables **jusqu'au 31/12**
chaque année, **règle configurable**.

2026-12-24 (réponses du propriétaire) :

- **Bienfaiteur·rice = marque posée à la main**, jamais automatique : en général une cotisation annuelle sans
  activité. Elle est permanente tant qu'on ne la retire pas (à confirmer si une année est utile).
- **Passeport voile = équivalent d'une licence.** Pas de relance automatique pour l'instant ; en revanche, pouvoir
  **filtrer** les adhérents à l'année dont la **licence** ou la **cotisation** est expirée.
- **Carte annuelle à 15 € ou 30 €** : tarif familial (50 % pour les membres supplémentaires d'une même famille,
  adhérents à l'année uniquement) ; chaque personne a son titre. C'est propre à l'association : **l'application reste
  générique**, ces règles ne vivent que dans le préréglage OuiRésa et les réglages.
- **Un import ne modifie jamais** les préférences de communication (désinscription).
- **Les personnes créées dans l'application comptent comme les autres** (listes, états, courriels).
- Les envois doivent pouvoir cibler les adhérents **par année**.
- Récupérer aussi les **clients non adhérents**, en listes par année (2025, 2026, 2027…).
- **Dates des clients** (vérifié sur les exports de `cnr-contacts` et des commandes) : la liste des clients n'en porte pas ; l'année vient des **commandes**, qui donnent aussi le participant (voir 4.7). Les commandes de 2026 sont exportées, pas encore les années précédentes.
- **Foyers** : les personnes d'une même famille se regroupent en foyer (affichage et recherche) ; chacune garde son
  propre titre et sa catégorie.
- **Remonter aux commandes de 2025 et de 2024, puis chaque année** : c'est la profondeur des listes « non adhérents ».

## 10. Sources

- Exports OuiRésa observés dans `cnr-contacts` (README et `workflows/scripts/segmenter.js`) : colonnes, encodage,
  titres reconnus. Aucune donnée n'est reprise dans ce dépôt.
