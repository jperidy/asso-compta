# Communication par e-mail (envois groupés)

**Statut : En développement (2026-12-24), questions tranchées par le propriétaire (section 8) ; construit en 0.1.38, en revue. Reste : lecture des retours, mentions légales (question 7 gardée ouverte).**

**Dépend de** [adherents-ouiresa.md](adherents-ouiresa.md) (adhérents, catégories, cotisation et licence).
Recoupe : [notifications](../notifications.md) (même transport et même file d'envoi), Adhésions et Partenaires
(d'où viennent les destinataires).
Maquettes : [communication.html](../maquettes/communication.html) (l'application),
[courriel.html](../maquettes/courriel.html) (le message reçu et la page de désinscription).

## 1. En bref

Une application **Communication** pour écrire un message en Markdown, choisir à qui il va (adhérents annuels,
adhérents saisonniers, administrateurs, un groupe…), retirer ou ajouter des personnes **pour cet envoi seulement**, puis
l'envoyer avec un gabarit unique aux couleurs du centre nautique. Tout message porte un lien de **désinscription de
toutes les communications**, et les personnes désinscrites ne reçoivent plus rien, quel que soit le public choisi.

Recommandation :

- **Envoyer par notre propre serveur SMTP** (celui d'o2switch, déjà réglé dans l'application), sans Brevo. À l'échelle
  du club (quelques centaines d'adresses), le service apporterait peu et coûterait une seconde base de contacts à
  synchroniser. Le transport reste **interchangeable** (un réglage) : si les mesures de délivrabilité sont mauvaises,
  on passe à un relais SMTP (Brevo en relais seulement, par exemple) sans toucher au reste.
- **Une délivrabilité maximale par la discipline, pas par l'outil** : authentification du domaine (SPF, DKIM, DMARC),
  un message par destinataire, cadence lente, désinscription en un clic (RFC 8058), pas de pisteur, texte brut en plus
  du HTML, adresses en erreur écartées automatiquement, montée en charge progressive.
- **En local, tout part dans Mailpit** (déjà dans `docker-compose.yml`), avec un garde-fou qui empêche un envoi
  réel depuis une copie de la base de production.
- Ce que cela coûte : environ 6 lots (section 6). Le plus délicat n'est pas l'écran mais la **file d'envoi sur un
  hébergement mutualisé** (pas de processus permanent) et la **qualité de la liste des adhérents** (section 4.3).

## 2. Besoin

- En tant que direction, j'écris un message (information, ouverture de saison, fermeture exceptionnelle, rappel de
  renouvellement) et je l'envoie à **tous les adhérents saisonniers**, **tous les adhérents à l'année** ou **tous les
  administrateurs**, en quelques minutes.
- Je choisis le public dans des **listes** (idéalement définies par des filtres, donc toujours à jour).
- Je peux **retirer** une personne de ce message (sans modifier la liste) ou **en ajouter** une.
- Je choisis le public **par année** (adhérents 2025, non adhérents 2024…), y compris les **clients non adhérents**
  (location, sortie collective), et je filtre ceux dont la cotisation ou la licence est **expirée**.
- Avant d'envoyer, je **vérifie toutes les adresses** (une adresse fausse abîme la réputation du domaine), je peux
  en **mettre une de côté à la main** (« à vérifier ») : elle ne reçoit plus rien jusqu'à ce que je la déclare bonne.
- Avant un envoi groupé, je **teste le message à une adresse de mon choix** (la mienne, par exemple) et je le vois
  tel que les destinataires le recevront.
- Une désinscription n'est **jamais** modifiée par un import.
- Je rédige en Markdown ; la mise en forme est agréable et **il est évident que le message vient du centre
  nautique** (nom, logo, couleurs, adresse).
- Chaque destinataire peut **se désinscrire de toutes nos communications** ; je vois qui l'a fait.
- Je veux un **fort taux de délivrabilité** : les messages arrivent en boîte de réception, pas en courrier
  indésirable.
- En développement, jamais d'envoi réel.

Hors périmètre (à ne pas confondre) : messages **transactionnels** de l'application (invitation, mot de passe,
alerte de sauvegarde), qui restent comme aujourd'hui et ne portent pas de désinscription ; statistiques
d'ouverture et de clic ; envoi de SMS ; automatisations (série de messages) ; formulaire d'inscription public à une
lettre d'information (voir question Q8).

## 3. Options étudiées

### 3.1 Brevo ou notre serveur SMTP

Constat de départ : [cnr-contacts](../../../cnr-contacts/README.md) pousse chaque semaine un export d'OuiRésa vers
Brevo (listes par catégorie, attributs). Le DNS du domaine autorise déjà o2switch, Brevo et OuiRésa dans le SPF, et
signe en DKIM pour o2switch et pour Brevo (voir `cnr-website/docs/o2switch.md`).

| Critère                    | Brevo (listes et campagnes chez eux)                                                                                                                                                  | Notre SMTP (o2switch), file dans l'application                                                                                                     |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Réputation de l'adresse IP | **Pour** : IP de messagerie en masse gérées par un professionnel.                                                                                                                     | **Contre** : IP mutualisée, partagée avec d'autres sites ; on subit leurs envois. **Pour** : un petit volume régulier et propre s'y comporte bien. |
| Débit et limites           | **Contre** : offre gratuite limitée à 300 envois par jour et signature « Envoyé avec Brevo » ([source](https://help.brevo.com/hc/en-us/articles/208580669)) ; au-delà, offre payante. | Limite horaire d'o2switch **non trouvée dans leur documentation : à demander** (Q2). Notre cadence lente s'y adapte quelle qu'elle soit.           |
| Erreurs et plaintes        | **Pour** : retours d'erreur et plaintes traités automatiquement.                                                                                                                      | **Contre** : à construire (lecture de la boîte des retours, lot 5). Les erreurs immédiates (adresse refusée) sont vues tout de suite.              |
| Désinscription             | Page et liste de blocage chez eux. **Contre** : deuxième endroit où une désinscription existe, à rapprocher de l'application.                                                         | **Pour** : un seul endroit (l'application), appliqué à tous les envois et à tous les publics.                                                      |
| Données personnelles       | **Contre** : un sous-traitant de plus, une copie de la liste des adhérents hors de nos sauvegardes.                                                                                   | **Pour** : tout reste dans l'application et ses sauvegardes chiffrées.                                                                             |
| Liste des destinataires    | **Contre** : synchronisation à maintenir (cnr-contacts, tâche hebdomadaire manuelle, identifiants uniques par e-mail et SMS).                                                         | **Pour** : le public est calculé au moment de l'envoi, d'après les adhésions réelles.                                                              |
| Statistiques (ouvertures)  | **Pour** : taux d'ouverture et de clic.                                                                                                                                               | Absentes volontairement. **Pour** : pas de pisteur, meilleur pour la vie privée et la délivrabilité (le pixel est un signal de publicité).         |
| Éditeur de messages        | Éditeur visuel riche.                                                                                                                                                                 | Markdown et un seul gabarit : moins souple, plus cohérent et plus rapide.                                                                          |
| Coût et dépendance         | Gratuit jusqu'à 300 par jour ; compte et clé à garder ; ce que cnr-contacts maintient disparaît.                                                                                      | Aucun coût ; un élément de moins à transmettre (voir `passation.md`).                                                                              |
| Mise en œuvre              | Rien à développer pour les envois, mais l'application doit quand même calculer les publics et exporter.                                                                               | Développement d'une file et d'une désinscription (lots 3 à 5).                                                                                     |

**Recommandation** : notre SMTP, avec le transport interchangeable. Brevo apporte surtout la gestion des retours et
la réputation d'IP, ce que l'on peut obtenir **plus tard et sans changer d'outil** en utilisant le relais SMTP de
Brevo (ou d'un autre service) comme simple tuyau : l'application garde les listes, la désinscription et l'historique.
Ce que Brevo apporte en plus (éditeur, statistiques) n'est pas demandé.

**Ce qui ferait changer d'avis** (indicateurs suivis dès le premier envoi, voir 5.4) : plus de 2 % d'adresses en
erreur définitive sur un envoi, une plainte de plus de 0,1 % signalée dans Google Postmaster Tools, un refus ou un
blocage répété chez un gros fournisseur (Orange, Gmail), ou une limite d'o2switch trop basse pour atteindre tout un
public en une soirée.

### 3.2 Un ou deux profils SMTP

Aujourd'hui `Organization.smtp*` sert aux messages de l'application. Un envoi groupé qui abîmerait la réputation
retarderait aussi les mots de passe oubliés. Option : un **second profil « Communications »**, vide par défaut (alors
on réutilise le premier). Recommandé : on le prévoit dans le modèle (lot 1) et on l'ouvre à la demande.

### 3.3 Où les destinataires viennent de quoi

Les adhérents viennent d'OuiRésa : il faut d'abord les importer dans l'application avec leurs catégories et leur
état (cotisation, licence), voir [adherents-ouiresa.md](adherents-ouiresa.md). C'est ce qui conditionne le plus la
qualité des envois.

## 4. Proposition fonctionnelle

### 4.1 Une application « Communication »

Onzième application de la plateforme ([plateforme-applications.md](../plateforme-applications.md)), module
facultatif (`modules.ts`), onglets :

| Onglet        | Contenu                                                                                                                                                         |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Envois**    | Les messages : brouillons, programmés, envoyés ; le suivi de chacun.                                                                                            |
| **Audiences** | Les listes enregistrées (filtres) : créer, modifier, voir le nombre d'adresses.                                                                                 |
| **Adresses**  | Les adresses à surveiller : à vérifier (marquées à la main), douteuses, en erreur, désinscrites ; pourquoi, depuis quand ; marquer bonne, corriger, réinscrire. |

Les réglages (identité de l'expéditeur, couleur, pied de page, serveur d'envoi, cadence) sont dans
**Administration > Communication**, avec le serveur SMTP existant.

Niveaux d'accès (le vocabulaire de la plateforme) :

| Niveau         | Peut                                                                                                                                                                                                       |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Complet        | Tout, **dont envoyer** et gérer les audiences et les adresses.                                                                                                                                             |
| Saisie limitée | Écrire et enregistrer des **brouillons**, choisir un public existant ; **pas d'envoi**. Un brouillon attend la validation d'une personne qui a le niveau Complet (même idée que « proposer une dépense »). |
| Lecture seule  | Voir l'historique et les messages envoyés.                                                                                                                                                                 |
| Aucun accès    | L'application n'apparaît pas.                                                                                                                                                                              |

Modèles de départ proposés : Administrateur et Direction = Complet ; Responsable d'activité et Accueil = Saisie
limitée ; Trésorier et Lecture (bureau, CA) = Lecture seule ; Salarié et Cabinet comptable = Aucun.

### 4.2 Écrire et envoyer un message

Une page qui affiche un message ne fait que l'afficher ; chaque changement a sa page, par un bouton (règle du
projet). Parcours :

1. **Envois > Nouveau message** crée un brouillon et ouvre sa **page de synthèse** : trois blocs (Public, Message,
   Envoi) avec ce qui est fait et ce qui manque, et un bouton par geste.
2. **Choisir le public** : cocher une ou plusieurs audiences (réunies). Le nombre d'adresses valides s'affiche, avec
   les écartées et leur raison (sans e-mail, désinscrit, adresse en erreur, doublon). Créer une audience à la volée
   mène à l'écran des audiences et revient.
3. **Vérifier les adresses** (étape à ne pas sauter) : la liste nominative, **une ligne par adresse e-mail** (voir
   4.6) avec le ou les noms des personnes qu'elle représente (« Camille, Alex : 2 personnes »), et la **qualité** de
   l'adresse (déjà reçue, non éprouvée, douteuse, à vérifier).
   - La page montre **toutes** les adresses (pas un extrait), avec recherche et filtres (_toutes, à vérifier, non
     éprouvées, retirées, ajoutées_).
   - Par ligne : **Retirer de ce message** (la ligne reste, barrée ; « Remettre » la rétablit) et **Marquer à
     vérifier**. Par sélection : retirer ou marquer plusieurs lignes d'un coup.
   - En haut : **Ajouter une personne** (recherche parmi les adhérents et contacts, ou une adresse saisie à la main,
     contrôlée). Ces retraits et ajouts **ne modifient jamais l'audience**.
   - Le bouton « J'ai vérifié les adresses » valide l'étape ; l'écran d'envoi la rappelle tant qu'elle n'est pas
     faite, et elle est à refaire après tout recalcul du public. Un message déjà préparé peut être **actualisé**
     (« Recalculer le public ») : les retraits et ajouts manuels sont conservés, les arrivées et départs de
     l'audience sont appliqués.
4. **Écrire le message** : objet, texte d'aperçu (la ligne grise dans la boîte de réception), corps en Markdown avec
   l'aperçu à côté (mis à jour pendant la saisie ; éditeur visuel ou Markdown au choix, avec une barre de mise en forme ; adresse d'expédition choisie parmi plusieurs ; sans JavaScript, l'aperçu montre le dernier enregistrement). Une aide
   rappelle la syntaxe permise.
5. **Envoyer un test** (avant tout envoi groupé) : le message complet part **à une ou plusieurs adresses au choix**.
   - Par défaut l'adresse du compte de la personne connectée ; on peut en saisir une autre, et **enregistrer ses
     adresses d'essai** (sa boîte Gmail, Orange, Outlook : on voit ainsi si le message arrive en boîte principale ou
     en indésirables). Jusqu'à 5 adresses par envoi de test.
   - Le message est identique à l'envoi réel, mais l'objet commence par « [TEST] » et le lien de désinscription est
     **inerte** (sa page dit « Ceci est un test, aucune désinscription n'a été faite »).
   - Un test **n'est pas un envoi** : il peut viser une adresse désinscrite ou mise de côté, ne change aucun état et
     n'apparaît pas dans les compteurs ; il est seulement noté (qui, quand, à quelle adresse, résultat).
   - Un test peut se refaire autant de fois que voulu, sans limite autre que la cadence normale. Chaque résultat
     (accepté par le serveur, ou refusé et pourquoi) est affiché par adresse.
   - En développement, il arrive dans Mailpit comme tout le reste ; en production, il part par le **vrai serveur**,
     donc il éprouve aussi la délivrabilité.
6. **Envoyer** : page de confirmation qui récapitule public, nombre, objet, durée estimée, liste de contrôle
   (**adresses vérifiées**, **test envoyé et message inchangé depuis**, aucun lien cassé, objet renseigné) ; deux
   choix : **maintenant** ou **programmer** (date et heure, de préférence matin de semaine). Si le message a été
   modifié après le dernier test, la ligne devient « test à refaire ». Le test est **exigé par défaut** (réglage
   Administration > Communication, désactivable). Un message envoyé ne se modifie plus : on le **duplique**.
7. **Suivi** : barre de progression, compteurs (envoyés, en attente, refusés, désinscrits depuis), liste des
   erreurs avec la raison ; bouton **Suspendre** / **Reprendre** et **Annuler** (les messages non partis ne partiront
   pas). Une copie du message tel que reçu reste consultable.

Pas de « Enregistrer sous un autre nom » ni de modèles multiples : **un seul gabarit**, les contenus changent.

### 4.3 Le public : d'où viennent les adresses

Les adhérents, leurs catégories et leur état viennent de la fiche
[Adhérents : import OuiRésa](adherents-ouiresa.md) (**préalable**) : une **personne** par adhérent, importée des
exports OuiRésa, avec une catégorie (_adhérent navigant à l'année_, _adhérent navigant saisonnier_,
_bienfaiteur·rice_, structure), un état **cotisation à jour** et un état **licence à jour**, calculés à la date
choisie d'après une règle de validité configurable (31 décembre par défaut). Les envois les **lisent** ; ils n'ont
plus à deviner ce qu'est un adhérent saisonnier.

> **Décision du 26/12/2026** : plus d’audience prédéfinie ni de catégorie écrite dans le code. Le propriétaire
> compose ses audiences avec des critères (cotisation, licence, achat, personne, groupe, utilisateur), dont les types
> viennent des données importées, et des années fixes ou relatives (en cours, précédente, 2 ou 3 précédentes).
> Ce qui suit est la conception d’origine.

Critères disponibles pour une audience (un filtre = des critères combinés par « et », plusieurs valeurs d'un même
critère par « ou »). Deux façons de juger, qui se combinent :

- **Pour l'année N** (celle des titres) : _catégorie en N_, _cotisation prise en N : oui / non_, _licence prise en N :
  oui / non_. Indépendant de la date du jour : « adhérents à l'année 2025 », « non adhérents 2026 ».
- **À une date** (aujourd'hui par défaut) : _cotisation à jour / à venir / expirée / aucune_, _licence à jour /
  expirée / aucune_, d'après la règle de validité.

| Critère                      | Valeurs                                                                                            |
| ---------------------------- | -------------------------------------------------------------------------------------------------- |
| **Année**                    | une ou plusieurs années (2025, 2026, 2027…) : « a eu un titre en N » ou « a acheté en N »          |
| Catégorie                    | navigant à l'année · navigant saisonnier · bienfaiteur·rice · structure · **client non adhérent**  |
| Cotisation                   | pour l'année N : oui / non ; à la date D : à jour · à venir · **expirée** · aucune                 |
| Licence                      | pour l'année N : oui / non ; à la date D : à jour · **expirée** · aucune ; type de licence         |
| Groupe                       | un ou plusieurs groupes tenus à la main (voir ci-dessous)                                          |
| Utilisateur de l'application | tous · avec accès Administration · salariés                                                        |
| A acheté (OuiRésa)           | un produit ou un type de produit, sur une période (stages de l'été, par exemple)                   |
| Adresse                      | renseignée, valide, non désinscrite (toujours exigé : une personne sans adresse n'apparaît jamais) |

Exemples demandés ou prévisibles :

| Public                                                              | Critères                                                         |
| ------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Adhérents à l'année 2025                                            | Année 2025 · catégorie navigant à l'année                        |
| Adhérents à l'année **dont la licence est expirée**                 | Catégorie navigant à l'année · licence expirée à la date du jour |
| Adhérents à l'année **dont la cotisation est expirée** (à relancer) | Navigant à l'année en 2025 · cotisation 2026 : non               |
| Non adhérents 2026                                                  | Année 2026 · catégorie client non adhérent                       |
| Adhérents saisonniers 2025 qui n'ont pas pris de carte en 2026      | Navigant saisonnier en 2025 · cotisation 2026 : non              |
| Bienfaiteurs·rices                                                  | Catégorie bienfaiteur·rice                                       |

Les **années** proposées sont celles des titres importés et des commandes importées (**2025 et 2024, puis chaque
année**, décision du propriétaire pour les clients non adhérents). Audiences **prédéfinies** à l'installation, **une par année disponible** pour celles qui en dépendent : adhérents
navigants à l'année N, adhérents navigants saisonniers N, **non adhérents N**, bienfaiteurs·rices, utilisateurs de
l'application. Les autres (par exemple « adhérents à l'année, licence expirée ») se créent et s'enregistrent.

**Groupes** : listes tenues à la main sur la fiche (Conseil d'administration, Bureau, Bénévoles, Presse…), pour
ce qu'OuiRésa ne sait pas. Ils remplacent `ca_bureau.csv` de cnr-contacts ; un **administrateur** est donc, au choix,
un membre du groupe « Conseil d'administration » (il peut ne pas avoir de compte) ou un utilisateur avec accès
Administration.

Règles qui s'appliquent **toujours**, à l'envoi, quel que soit le public : une adresse désinscrite ou en erreur
définitive est écartée ; une même adresse reçoit **un seul** message (couple ou fratrie partageant une adresse,
parent d'un mineur) ; une adresse invalide ou absente est signalée. L'adresse d'un mineur est celle de son parent :
le message commence par « Bonjour, » sauf si le prénom du destinataire est sûr.

### 4.4 Le message reçu (gabarit unique)

Le [rendu](../maquettes/courriel.html) montre un message type. Principes :

- **En-tête** aux couleurs de l'association : logo et **nom du centre nautique en toutes lettres** (texte, pas
  seulement l'image, car beaucoup de clients bloquent les images), puis un bandeau de couleur de la marque.
- **Corps** sur 600 pixels de large, police de système, texte sombre sur fond clair (contraste vérifié), titres,
  paragraphes, listes, citations, un ou deux **boutons**, images avec texte alternatif.
- **Signature** : le nom de la personne qui écrit (champ du message) puis le centre nautique, adresse, téléphone,
  site.
- **Pied de page** (non modifiable) : pourquoi la personne reçoit ce message (« Vous recevez ce message car vous
  êtes adhérent ou client du centre nautique »), identité et adresse postale de l'association, lien
  **« Se désinscrire de toutes nos communications »**, lien vers la politique de confidentialité, adresse de
  réponse.
- **Expéditeur** : le nom de l'association et une adresse de son domaine (`contact@…`). Les réponses vont à la
  boîte de l'association (Reply-To) : une vraie personne répond.
- **Version texte** générée à partir du Markdown (même contenu, mêmes liens), toujours jointe.
- **Mode sombre** et **téléphone** : gabarit en tableaux, couleurs qui supportent l'inversion automatique,
  boutons assez grands.

Syntaxe Markdown permise (le HTML brut est refusé, pas de script, pas de formulaire) : titres de niveau 2 et 3,
gras, italique, listes, citations, liens, images, séparateur, et deux ajouts : un **bouton** `[[Texte du bouton|https://…]]`
et un **encadré** `> [!info] Texte`. Les liens sont limités à `https:`, `http:` et `mailto:`. Variables : aucune par
défaut ; `{{prénom}}` est possible sous les conditions de 4.6 (Q6).

Réglages du gabarit (Administration > Communication) : nom affiché, logo (celui de l'association), **couleur de la
marque** (nouveau réglage, par défaut le bleu de l'application), texte de signature, pied de page, adresse de
réponse. Les couleurs sont vérifiées pour le contraste (RGAA) à l'enregistrement.

### 4.5 La désinscription

- Chaque message contient un lien personnel `…/desinscription/<clé>` et les en-têtes `List-Unsubscribe` et
  `List-Unsubscribe-Post: List-Unsubscribe=One-Click` (désinscription en un clic depuis Gmail, Yahoo, Apple Mail).
- La page publique affiche « Se désinscrire de toutes les communications du centre nautique ? » avec un **bouton**
  (une simple visite ne désinscrit pas : les antivirus et les aperçus de liens ouvrent les liens). Après le clic :
  confirmation, et un lien « Je me suis trompé, me réinscrire ».
- **Toutes les communications** : un seul état par adresse, pas de choix par sujet (décision demandée par le
  propriétaire). Les messages transactionnels (mot de passe, invitation, alerte de sauvegarde, reçu fiscal demandé)
  ne sont pas concernés : ils répondent à une action de la personne.
- Une désinscription prend effet **tout de suite**, y compris pour un envoi en cours.
- **La désinscription appartient à l'adresse, pas à la fiche, et aucun import ne la touche** : un réimport OuiRésa
  (ou une modification de la personne) ne réinscrit jamais personne. Si l'adresse d'une personne désinscrite change,
  la **nouvelle adresse hérite** de l'état « désinscrit » (la fiche garde le lien avec l'ancienne désinscription) ; seul
  le personnel peut réinscrire, avec une raison (décidé). Conséquence assumée : sur une adresse **partagée** par une
  famille, une désinscription écarte toute la famille.
- Le personnel peut enregistrer une désinscription demandée par téléphone ou par réponse (avec la raison), et ne peut
  **réinscrire** qu'avec une raison écrite (preuve du consentement). Ces actions sont dans le journal d'activité.
- La fiche du contact affiche « Désinscrit des communications le … » et un lien vers l'historique des envois reçus.
- **Reprise de l'existant** : à la bascule, on importe une fois la liste des adresses désinscrites ou en erreur chez
  Brevo (export CSV) pour ne pas écrire à quelqu'un qui s'est déjà désinscrit.

Cadre juridique (**À vérifier** avec la CNIL ou un conseil avant le premier envoi à des non-adhérents) : l'envoi de
prospection par e-mail à des particuliers repose en principe sur un consentement préalable (article L.34-5 du CPCE),
avec une exception pour les clients déjà acquis et des services analogues, et un droit d'opposition simple et
gratuit à chaque message ([CNIL](https://www.cnil.fr/fr/communication-electronique-quelles-règles)). Un message
d'information à ses membres n'est pas de la prospection commerciale, mais la frontière (stage proposé à des
anciens clients, par exemple) est à trancher : en pratique, **tout message, quel qu'il soit, porte la
désinscription**, comme demandé. Q7 liste ce qu'il faut confirmer.

### 4.6 Des adresses fiables, et les foyers qui partagent une adresse

**Une personne n'est pas une adresse.** Dans l'application, l'identité d'une personne est son nom et sa date de
naissance (voir [adherents-ouiresa.md](adherents-ouiresa.md)), jamais son e-mail : un couple, une fratrie ou un parent
et ses enfants gardent chacun leur fiche, leurs titres et leur catégorie. C'est ce qui évite la perte de personnes
que subit `cnr-contacts`, où Brevo ne connaît qu'**un contact par adresse**.

**À l'envoi, c'est l'adresse qui compte.** Le public se calcule **par personne**, puis les personnes sont regroupées
**par adresse** : l'adresse reçoit **un seul message** si au moins une de ses personnes correspond au public. La liste
des destinataires montre une ligne par adresse avec les noms (« 3 personnes ») et la raison de chacune ; retirer la
ligne retire l'adresse. Le message commence par « Bonjour, » ; `{{prénom}}` n'est utilisé que si **toutes** les
personnes de l'adresse sont adultes et s'appellent par des prénoms différents (« Bonjour Camille et Alex, »).

**Adresses douteuses : plusieurs couches, de la moins chère à la plus risquée.**

| Couche                                            | Ce qu'elle attrape                                                                                                                                         | Coût et limite                                                                                                       |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| **1. Forme** (à la saisie et à l'import)          | Espaces, majuscules, deux `@`, point final, caractères interdits.                                                                                          | Local, immédiat.                                                                                                     |
| **2. Fautes de frappe** (suggestion)              | `gmial.com`, `gmail.fr`, `hotmial.fr`, `wanadoo.com` : on propose la correction, jamais appliquée seule.                                                   | Liste de domaines courants, locale.                                                                                  |
| **3. Adresses de remplissage**                    | `test@`, `xxx@`, `a@a.fr`, `pasdemail@…`, domaines jetables ; **même adresse portée par 3 noms de famille différents ou plus** (une famille en a un seul). | Listes réglables. Détecte l'adresse « partagée par 17 inconnus » vue chez `cnr-contacts`.                            |
| **4. Domaine** (contrôle DNS)                     | Domaine qui n'existe pas ou sans serveur de messagerie (enregistrement MX ou, à défaut, A).                                                                | Une requête DNS, gratuite, mise en cache et revérifiée une fois par mois. Ne voit pas la boîte.                      |
| **5. Résultat réel, en continu**                  | Refus immédiat du serveur, retour d'erreur différé (boîte inexistante, pleine, bloquée), plainte.                                                          | Seul signal fiable. Alimente `MailAddress` (lot 5) ; une erreur **définitive** écarte l'adresse.                     |
| **6. Disjoncteur** (arrêt automatique d'un envoi) | Une adresse fausse qui ne se voit qu'à l'envoi.                                                                                                            | Si plus de 5 % (réglable) des messages d'un envoi sont refusés ou renvoyés, l'envoi **se met en pause** et prévient. |

Ce que l'on ne fait **pas** :

- **Pas de « sonde SMTP »** (se connecter au serveur du destinataire et demander `RCPT TO` sans envoyer). Gmail,
  Orange et la plupart l'acceptent pour tout ou le refusent ; elle ressemble à une attaque et **peut faire
  inscrire notre adresse IP partagée sur une liste de blocage**, ce qui est exactement ce que l'on veut éviter.
- **Pas de garantie qu'une boîte existe avant d'écrire** : seule la couche 5 le prouve. D'où le disjoncteur et la
  progressivité (montée en charge, section 5.4).

**Un statut de qualité par adresse** (voir 4.7) : `déjà reçue` (au moins une remise sans erreur), `non éprouvée`
(forme et domaine corrects, jamais envoyée), `douteuse` (faute probable, adresse partagée par des inconnus,
remplissage), `invalide` (forme ou domaine), `à vérifier` (mise de côté **à la main**), puis les états d'écartement
`en erreur` et `désinscrite`. **Les `douteuses`, `invalides` et `à vérifier` ne reçoivent rien** ; les `non
éprouvées` partent **en tête de file**, de sorte que le disjoncteur réagisse avant que le gros du public soit parti.
**Aucun service externe de vérification n'est utilisé** (décision du propriétaire) : les adresses ne quittent pas
l'application.

### 4.7 Les adresses à surveiller, et le marquage « à vérifier »

L'onglet **Communication > Adresses** liste toutes les adresses problématiques, avec filtres : **à vérifier** (marquées
à la main), **douteuses** (détectées par les contrôles), **en erreur** (refus ou retour d'un envoi),
**désinscrites**. Pour chacune : la personne, le problème, depuis quand.

**Marquer à la main.** Depuis cet onglet (« Marquer une adresse à vérifier »), depuis la page « Vérifier les adresses »
d'un message (par ligne ou par sélection), ou depuis la fiche d'une personne, on peut **mettre une adresse de côté** avec
un motif (faute de frappe probable, adresse d'un club et non d'une personne, adresse partagée par des inconnus,
message revenu en erreur, autre) et une note. Dès l'enregistrement :

- l'adresse **ne reçoit plus aucun message**, dans aucun envoi, **y compris ceux déjà préparés** ;
- elle reste exclue **jusqu'à ce que vous la déclariez bonne** (« Marquer bonne ») : aucune règle automatique ne la
  rétablit ;
- il est écrit dans le journal d'activité qui l'a mise de côté, quand et pourquoi.

**Marquer bonne.** Rétablit l'adresse et la **confirme** : les contrôles automatiques de forme et de domaine ne la
remettent plus en cause (la personne a décidé). Mais la réalité reste prioritaire : une **erreur définitive d'un envoi**
(boîte inexistante) l'écarte de nouveau, et une **désinscription** reste toujours obéie. **Corriger l'adresse** se
fait sur la fiche de la personne (sa page propre) ; la nouvelle adresse repasse par les contrôles et n'hérite pas de
la mise de côté, mais hérite d'une désinscription (décision du propriétaire).

**Droits.** Niveau Complet : marquer, rétablir, réinscrire. Saisie limitée : **marquer à vérifier**
(prudence) mais pas rétablir. Lecture : consulter.

## 5. Proposition technique

### 5.1 Modèle de données

Tables nouvelles (une migration SQLite et une MariaDB, `db-migration`) :

| Table                          | Rôle                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `MailAddress`                  | Une ligne par adresse déjà utilisée : `email` unique (minuscules), `key` aléatoire (le lien de désinscription), `status` (ACTIVE, UNSUBSCRIBED, BOUNCED, COMPLAINED), date, raison, source (lien, personnel, import Brevo, retour d'erreur), **qualité** (VALID, UNPROVEN, SUSPECT, INVALID) avec motif et date du dernier contrôle (forme, domaine), dernière remise réussie, `inheritedFrom` (adresse précédente d'une personne désinscrite), **mise de côté manuelle** (`heldAt`, `heldBy`, motif, note) et **confirmée bonne** (`confirmedAt`, `confirmedBy`). **C'est la liste d'écartement : on ne la purge jamais pour les désinscrits.** |
| `MailGroup`, `MailGroupMember` | Groupes tenus à la main : nom, membres (`contactId`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `MailAudience`                 | Nom, critères (JSON validé par un schéma du domaine).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `MailCampaign`                 | Objet, texte d'aperçu, corps Markdown, auteur, état (DRAFT, PENDING_APPROVAL, SCHEDULED, SENDING, PAUSED, SENT, CANCELLED), dates, audiences retenues, `addressesReviewedAt/By` (étape « adresses vérifiées », remise à zéro par un recalcul), `contentHash` (empreinte de l'objet et du corps), HTML et texte rendus à l'envoi (pour pouvoir relire exactement ce qui est parti).                                                                                                                                                                                                                                                               |
| `MailRecipient`                | Une ligne par **adresse** destinataire d'un message : `addressId`, les personnes qu'elle représente (identifiants et noms au moment de l'envoi), **origine** (AUDIENCE ou AJOUT), **retiré** (booléen, avec qui et quand), état (PENDING, SENT, FAILED, SKIPPED), raison, `messageId`, date, tentatives.                                                                                                                                                                                                                                                                                                                                         |
| `MailTestAddress`              | Les adresses d'essai enregistrées par un utilisateur : `userId`, `email`, libellé.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `MailTestSend`                 | Un test : `campaignId`, adresse, qui, quand, `contentHash` au moment du test, résultat (accepté, refusé, raison). Sert à dire « test fait, message inchangé » ou « test à refaire ». Purgé avec le message.                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `Organization`                 | Réglages : test exigé avant envoi (oui par défaut), couleur de marque, signature, pied de page, adresse de réponse, cadence, second profil SMTP optionnel, secret de signature.                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Personnes et titres            | Viennent de [adherents-ouiresa.md](adherents-ouiresa.md) (`Person`, `Subscription`) : aucune table d'adhésion propre au module.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

Le domaine (`src/lib/domain/`) contient, sans E/S : le schéma des critères, l'évaluation d'un filtre sur des
données déjà lues, le rendu Markdown → HTML et texte, la normalisation des adresses, le calcul de cadence. Les
services (`services/communication.ts`, `mail-queue.ts`, `mail-audience.ts`, `mail-address.ts`) sont les seuls à
écrire. Les routes restent minces, en français : `/communication`, `/communication/[id]`,
`/communication/[id]/public`, `/communication/[id]/destinataires`, `/communication/[id]/message`,
`/communication/[id]/test`, `/communication/[id]/ajout`, `/communication/[id]/envoyer`,
`/communication/audiences`, `/communication/adresses`, `/communication/adresses/marquer`,
`/desinscription/[cle]` (publique).

### 5.2 Rendu du message

- Markdown : une bibliothèque légère (markdown-it, HTML brut désactivé, liste blanche de protocoles pour les liens) ;
  les deux ajouts (bouton, encadré) sont des règles à nous. Le HTML produit passe ensuite dans le gabarit, qui met les
  styles **en ligne** (les clients de messagerie ignorent les feuilles de style) ; aucune dépendance d'exécution
  lourde, pas de navigateur sans écran.
- Le texte brut est dérivé du même arbre Markdown (liens écrits en toutes lettres).
- Images : le logo et les images du message sont servis par une route publique, avec une adresse stable, en HTTPS,
  sur notre domaine (ni raccourcisseur ni redirection de suivi). Pièces jointes **non** prises en charge (poids,
  filtres anti-spam) ; on met un lien vers un document.
- Test automatique du rendu : liens, textes alternatifs, longueur de l'objet, rapport texte/image, poids du HTML
  (sous 100 Ko, seuil au-delà duquel Gmail coupe le message).

### 5.3 File d'envoi sur hébergement mutualisé

Passenger peut arrêter le processus quand personne ne visite l'application : il n'y a pas de tâche de fond fiable.
On réutilise ce qui existe déjà pour les sauvegardes et les rappels (`/rappels/soir`, jeton de la tâche planifiée
de cPanel) :

1. **Envoyer** marque le message SENDING et crée les lignes `MailRecipient` (PENDING).
2. Une **tâche planifiée de cPanel** appelle toutes les 5 minutes `/rappels/courriels` (même en-tête
   `Authorization`). Chaque appel envoie un **lot** dans une durée bornée (par exemple 50 s, soit une trentaine de
   messages à un message toutes les 1,5 à 2 s) puis rend la main. Le premier lot part dès le clic pour que
   « maintenant » veuille dire maintenant.
3. La cadence et la taille des lots sont des réglages (valeurs prudentes par défaut) ; elles respectent la limite
   horaire d'o2switch une fois connue (Q2).
4. **Reprise sans doublon** : une ligne passe PENDING → SENDING (verrou avec date) → SENT ; un lot interrompu est
   repris au prochain appel ; l'identifiant du message est enregistré avant l'envoi.
5. À chaque lot, avant d'envoyer, on **relit** l'adresse : désinscrite, **mise de côté à la main**, en erreur ou
   devenue invalide depuis le début ? alors SKIPPED (avec la raison). Un message préparé ne contourne donc jamais
   un marquage fait après coup.
6. Erreurs : refus immédiat de l'adresse (code 5xx) → BOUNCED définitif ; erreur temporaire (4xx, délai dépassé)
   → nouvel essai jusqu'à 3 fois sur 24 heures, puis FAILED.

Sans la tâche planifiée, l'envoi continue quand quelqu'un ouvre la page de suivi (appel à chaque rafraîchissement) :
plus lent, mais jamais bloqué. La page « Suivi » le dit.

### 5.4 Délivrabilité

C'est le critère premier. Ce qui est **déjà en place** (`cnr-website/docs/o2switch.md`) : SPF autorisant o2switch,
DKIM d'o2switch, DMARC en `p=none`. Ce qu'il faut **faire**, dans l'ordre :

**Domaine (avant le premier envoi)**

1. Vérifier SPF, DKIM et DMARC du domaine d'envoi avec l'outil « Délivrabilité du courrier » de cPanel et un envoi
   d'essai vers un testeur (mail-tester ou équivalent).
2. L'adresse **From** est sur le domaine de l'association (alignement SPF/DKIM avec DMARC), jamais une adresse
   Gmail.
3. **DMARC** : les rapports (`rua`) sont aujourd'hui envoyés à Brevo ; si Brevo n'est plus utilisé, les rediriger vers
   une boîte de l'association ou un service gratuit de lecture de rapports. Garder `p=none` pendant les premiers
   mois, puis `quarantine` quand les rapports sont propres (déjà noté « à faire un jour »).
4. Enregistrer le domaine dans **Google Postmaster Tools** (réputation, taux de plaintes) et, si possible, dans le
   programme de retours de plaintes d'Orange.
5. Une adresse de retour (`Return-Path`) dédiée, lue par l'application (lot 5) pour classer les erreurs différées.

**Message**

6. **Un message par destinataire** (jamais d'adresses en copie cachée), identifiant unique, date correcte.
7. En-têtes `List-Unsubscribe` (https) et `List-Unsubscribe-Post` conformes à la [RFC 8058](https://www.rfc-editor.org/rfc/rfc8058),
   et lien visible dans le pied. Exigés par Gmail et Yahoo pour les expéditeurs en masse (la barre de 5 000
   messages par jour est loin de nous, mais les mêmes règles améliorent l'accueil) ; plaintes à garder **sous 0,1 %**
   (limite à ne pas atteindre : 0,3 %) ([Google](https://support.google.com/a/answer/14229414)).
8. Version texte jointe, HTML léger et propre, **pas de pixel de suivi, pas de redirection de lien**, liens vers
   notre propre domaine, images avec texte alternatif, objet honnête (pas de majuscules ni de « GRATUIT »).
9. `Reply-To` vers une boîte surveillée ; les réponses sont lues (un destinataire qui répond améliore la
   réputation).

**Cadence et hygiène**

10. **Débit lent et régulier** (1,5 à 2 s entre deux messages), jamais plus d'un envoi groupé par jour, de
    préférence en matinée en semaine.
11. **Montée en charge** : le premier envoi à un public restreint (le bureau, puis une centaine d'adresses), puis le
    reste ; l'écran de confirmation le rappelle tant que l'historique est vide.
12. **Hygiène de liste** : adresses en erreur définitive écartées automatiquement ; adresses de saisie douteuse
    (`@gmial.com`, `test@`) signalées à la création du public ; les adhérents qui n'ouvrent plus rien ne peuvent pas
    être repérés (pas de pisteur) : on ne garde que ceux qui ont une adhésion récente.
13. Un contact **inactif** (case existante) n'est jamais dans un public.

**Mesures de réussite** (relevées après chaque envoi dans la page de suivi) : part d'adresses refusées, part de
désinscriptions (sous 0,5 % attendu), plaintes (Postmaster Tools), arrivée en boîte principale sur des comptes de
test Gmail, Outlook, Orange, Yahoo (3 comptes personnels d'essai, à faire au premier envoi).

### 5.5 Transport et mode local

- `services/mail.ts` (`sendMail`) reste le point d'envoi ; on lui ajoute un **transport sélectionnable** : profil
  « Application » (existant) ou profil « Communications » (second jeu de réglages, facultatif), SMTP uniquement
  (compatible avec Brevo ou tout autre relais le jour où l'on veut).
- **Local** : le service `mail` de `docker-compose.yml` (Mailpit, interface sur le port 8025) reçoit tout. Pour que ce
  ne soit **pas une simple habitude** mais une garantie : une variable `MAIL_SINK=mail:1025` (définie dans le
  `docker-compose.yml` de développement et dans les tests) **force** tous les envois, groupés ou non, vers cette adresse,
  **quels que soient les réglages enregistrés en base**. Cela protège le cas réel : une copie de la base de
  production restaurée en local contient le vrai serveur SMTP et les vraies adresses. Sans la variable et hors
  production (`ORIGIN` non public), l'envoi groupé est **refusé** avec un message clair.
- Un bandeau jaune « Envoi de test : les messages arrivent dans Mailpit » s'affiche en haut de l'application tant que
  `MAIL_SINK` est défini.
- Les tests d'intégration lisent Mailpit (API) ou un transport en mémoire ; aucun test n'ouvre de connexion
  sortante.

### 5.6 Sécurité et données personnelles

- **Liens de désinscription** : la clé est aléatoire (128 bits), propre à l'adresse et stable (un vieux message
  garde un lien valable) ; la page publique n'indique que « cette adresse » masquée (`j***@…`), jamais d'autres
  données ; l'action est un POST protégé contre les envois croisés (jeton lié à la clé) ; limitation du débit des
  essais.
- **Pas de HTML brut** venant du Markdown (pas d'injection) ; échappement partout ailleurs ; liens vérifiés.
- **Données** : les adresses ne quittent pas l'application (sauf vers le serveur SMTP). Les destinataires de chaque
  message sont gardés (preuve de ce qui est parti) puis **purgés après 3 ans** (réglable), sauf `MailAddress` des
  personnes écartées. La politique de confidentialité mentionne les envois groupés et la désinscription. À ajouter au
  registre des traitements de l'association.
- **Sauvegarde** : toutes les tables sont dans la sauvegarde existante ; le secret éventuel est chiffré avec
  `BACKUP_PASSPHRASE` comme le mot de passe SMTP.
- **Application privée** : seules `/desinscription/*` et les images du gabarit sont publiques ; elles portent
  `noindex` et n'exposent rien d'autre.
- **Journal d'activité** : création, validation, envoi, annulation, désinscription saisie, réinscription.

### 5.7 Accessibilité et téléphone

Sur téléphone, les tableaux de destinataires et d'adresses deviennent des **cartes** (une par adresse, avec ses libellés et ses boutons), rien n'est retiré (règle `responsive`).

L'application respecte le RGAA (écrans, formulaires, aperçu par onglets au clavier). Le message est aussi une page à
rendre accessible : structure de titres, texte alternatif, contraste ≥ 4,5:1, lien de désinscription lisible, texte
brut équivalent, `lang="fr"`, boutons à cible d'au moins 44 px. Contrôle à chaque changement de gabarit.

## 6. Découpage en lots

Chaque lot est utilisable seul et se termine par ses tests (unitaire, intégration, e2e avec axe), le manuel `/aide` et
les documents.

| Lot | Contenu                                                                                                                                                                                                                                                                                                                                                        | Risque                                                     |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| 1   | **Socle** : tables, `MailAddress` **et contrôle des adresses (forme, fautes, remplissage, domaine DNS)**, `MAIL_SINK` et garde-fou local, transport sélectionnable, réglages de l'expéditeur, gabarit et rendu Markdown (HTML + texte), **message de test envoyé à une adresse au choix** (adresses d'essai enregistrées, `MailTestSend`). Aucun envoi groupé. | faible : l'on peut déjà vérifier le rendu dans Mailpit     |
| 2   | **Publics** : groupes, audiences à filtres (catégories, cotisation, licence, groupes), nombre d'adresses, adresses écartées et leurs raisons, onglet Audiences, **onglet Adresses (liste des adresses à surveiller, marquage « à vérifier » et « marquer bonne »)**. **Suppose les lots M1 à M3 de [adherents-ouiresa.md](adherents-ouiresa.md).**             | moyen                                                      |
| 3   | **Message** : brouillons, rédaction avec aperçu, **page « Vérifier les adresses » (toutes les adresses, filtres, sélection, retrait, ajout, marquage « à vérifier »)**, étape de contrôle avant l'envoi (adresses vérifiées, test fait et à jour), page de synthèse, niveaux d'accès (dont brouillon à valider).                                               | moyen                                                      |
| 4   | **Envoi et désinscription** : file d'envoi, **disjoncteur (pause automatique si trop de refus)**, tâche planifiée, cadence, programmation, suspension, page publique de désinscription, en-têtes RFC 8058, suivi du message.                                                                                                                                   | **élevé : reprise sans doublon, mutualisé, vraies boîtes** |
| 5   | **Retours d'erreur et délivrabilité** : lecture de la boîte de retour, classement des erreurs définitives, onglet Adresses complet (erreurs réelles), import de la liste Brevo, indicateurs après envoi.                                                                                                                                                       | moyen : analyse de messages de retour                      |
| 6   | **Finition** : réinscription, purge, accessibilité du message, documents, [notifications](../notifications.md) branchables sur la même file.                                                                                                                                                                                                                   | faible                                                     |

Premier envoi réel conseillé après le lot 4 : bureau et administrateurs, puis un public de 100, puis le reste.

## 7. Risques et points d'attention

- **Réputation d'une IP partagée** : sur laquelle nous n'avons pas la main. Atténuation : volume faible et propre,
  mesures de 5.4, possibilité de passer par un relais sans rien réécrire.
- **Limite horaire d'o2switch** inconnue : peut obliger à étaler un envoi sur plusieurs heures (les lots le gèrent) ;
  si elle est très basse, relais externe.
- **Retours d'erreur différés** : sans lot 5, une adresse morte n'est connue qu'au refus immédiat. Un message de
  retour est lu dans une boîte IMAP d'o2switch (identifiants à ajouter dans les réglages).
- **Données d'adhésion incomplètes ou périmées** : si le public « adhérents saisonniers » est faux, on écrit aux
  mauvaises personnes. L'écran de public montre les noms avant l'envoi, l'import OuiRésa dit sa date (« dernier import
  il y a 30 jours »), et la liste est toujours relue.
- **Désinscription mal appliquée** : le pire des défauts. Contrôles : vérification à chaque lot, test d'intégration
  qui lance un envoi en désinscrivant au milieu, aucune route d'envoi qui contourne `MailAddress`.
- **Coexistence avec cnr-contacts et Brevo** : les deux peuvent écrire aux mêmes personnes ; une désinscription
  faite ici n'est pas connue de Brevo (et inversement) tant que les deux existent. Décider de la fin de Brevo (Q3).
- **Dépôt public** : pas d'adresses réelles dans les tests, les captures ni les maquettes.
- **Hébergement des images** du message : si l'application est indisponible, les images disparaissent des vieux
  messages (le nom du centre est aussi en texte).

## 8. Questions ouvertes

Réponses du propriétaire du 2026-12-24 (tout est décidé sauf Q7) :

1. **Adhérents** : résolu par [adherents-ouiresa.md](adherents-ouiresa.md).
2. **Limite d'envoi d'o2switch** : inconnue, donc **tout est réglable** (Administration > Communication) : durée d'un
   lot, pause entre deux messages, plafond par heure et par jour. Les valeurs par défaut sont prudentes.
3. **Brevo : on le quitte.** Une fois le lot d'envoi en service, on importe sa liste d'écartement, on arrête les
   campagnes, `cnr-contacts` n'est plus utilisé. Les rapports DMARC sont à rediriger à ce moment.
4. **Un seul profil SMTP** (celui de l'application). Le second profil du 3.2 est abandonné.
5. **Qui envoie : toute personne qui a accès à l'application.** L'application n'a donc que deux niveaux : _Complet_
   (écrire et envoyer) et _Lecture seule_ ; pas de saisie limitée ni de validation d'un brouillon par un autre.
6. **Prénom** : seulement quand c'est possible (toutes les personnes de l'adresse sont des adultes aux prénoms
   différents) ; « Bonjour, » sinon.
7. **Cadre juridique : à garder en question.** Ce qu'il faut confirmer (CNIL ou conseil) : base légale d'un message
   d'information aux adhérents, et d'un message commercial (stages) aux anciens clients. Tout message porte déjà la
   désinscription.
8. **Formulaire d'inscription public** : non, pas pour le moment.
9. **Programmation et approbation** : non pour le moment (envoi immédiat seulement ; ni programmation ni validation).
10. **Statistiques** : le minimum nécessaire (envoyés, refusés, désinscrits depuis), pas d'ouverture ni de clic.
11. **Couleurs** : celles de roscoff-nautique.com (bleu-vert `#03797e`, or `#d29e00`), comme dans le rendu de la
    maquette ; deux réglages.

## 9. Décisions

2026-12-24 (propriétaire) : un réimport ne modifie jamais les désinscriptions ; les personnes créées dans l'application
reçoivent les mêmes courriels que les personnes importées ; le public se choisit **par année** (et pas seulement à la
date du jour) ; les **clients non adhérents** sont ciblables par année ; filtrer les adhérents à l'année dont la
cotisation ou la licence est expirée ; les adresses fausses abîment la réputation du domaine : il faut un moyen de les
repérer avant d'écrire en masse (section 4.6). Les adhérents et les familles à adresse partagée : voir 4.6.

2026-12-24 (réponses du propriétaire) :

- **La nouvelle adresse d'une personne désinscrite hérite de la désinscription** ; seul le personnel réinscrit, avec une raison.
- **Aucun service externe de vérification d'adresses** : on s'en passe (option supprimée de la fiche).
- **Disjoncteur** : 5 % de refus ou renvois, à régler après le premier envoi réel.
- **Années des clients non adhérents** : on remonte aux commandes de **2025 et 2024, puis chaque année**.
- **Réponses aux questions ouvertes** : voir la section 8 (réglages d'envoi configurables, on quitte Brevo, un seul
  profil SMTP, toute personne ayant accès envoie, pas de programmation ni de formulaire public pour le moment).
- **Test avant envoi groupé** : à une adresse de son choix (la sienne par exemple), adresses d'essai enregistrables,
  test exigé par défaut, sans effet sur les désinscriptions ni les compteurs (4.2, étape 5).
- **Avant tout envoi, pouvoir vérifier toutes les adresses**, en retirer ou en ajouter (page « Vérifier les adresses »).
- **Liste des adresses problématiques** et **marquage manuel « à vérifier »** : l'adresse ne reçoit plus rien tant que le propriétaire ne l'a pas déclarée bonne (4.7).

## 10. Sources

Consultées le 2026-12-24.

- [Brevo : limites du plan gratuit](https://help.brevo.com/hc/en-us/articles/208580669) (300 envois par jour, 100 000 contacts, bandeau « Envoyé avec Brevo »).
- [Google : exigences des expéditeurs en masse](https://support.google.com/a/answer/14229414) (authentification,
  désinscription en un clic, taux de plaintes).
- [RFC 8058](https://www.rfc-editor.org/rfc/rfc8058) : désinscription en un clic.
- [CNIL : communications par voie électronique aux prospects et clients](https://www.cnil.fr/fr/communication-electronique-quelles-règles) (consentement, exception client, droit d'opposition) ; **ne tranche pas** le cas des communications d'une association à ses membres.
- État du DNS et des boîtes du domaine : `cnr-website/docs/o2switch.md`.
- Limite d'envoi d'o2switch : **non trouvée**, à demander.
