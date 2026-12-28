# asso-compta

Gestion des factures, devis et écritures pour les associations non soumises à la TVA.

- Caisse : suivi des espèces, comptage et écarts
- Banque : import OFX, soldes et courbe de trésorerie, rapprochement, règles de classement
- Budget : atterrissage de l’année d’après la comptabilité, trésorerie comparée année par année, plan d’investissement
- Reprise d’un historique tenu dans un tableur, par fichiers CSV
- Dépenses et justificatifs, notes de frais, aide au choix de la catégorie
- Devis, factures, avoirs, PDF, contrôle du prix minimum
- Caisse enregistreuse (module facultatif) : articles avec image, encaissement au téléphone, clôture de journée
- Reprise des ventes d’un outil de billetterie ou de réservation (OuiRésa, ou format ouvert en CSV),
  chiffre d’affaires, rapprochement des encaissements, régularisations de clôture
- Inventaire du matériel : une fiche par équipement (photos, documents, journal des réparations), objets composés,
  catégories et flottes,
  immobilisations et amortissements indicatifs, maintenances planifiées et rappelées 30 jours avant
- Conventions (subventions, partenariats) : documents, échéancier, versements rattachés à la banque
- Emprunts : échéancier calculé d’après le contrat, déblocages successifs, perspective à cinq ans
- Adhérents par année (cotisations, licences, foyers, filtres par critères) avec reprise des exports OuiRésa, et courriels envoyés à plusieurs personnes (audiences, vérification des adresses, test, désinscription, cadence réglable)
- Actions de l’équipe et projets (module facultatif) : responsables, échéances, maintenances confiées, préparation d’un projet, placement dans
  les heures prévues, résumé hebdomadaire par e-mail.
- Temps de travail (module facultatif) : contrats, prévisionnel annuel, calendrier de saisie (année, mois, semaine) avec atterrissage en direct, heures
  supplémentaires, contrôles de la convention du sport, fiches navettes de paie en PDF
- Modules activables selon les besoins
- Tableau de bord et liste « À faire »
- Manuel d’utilisation intégré (menu « Aide ») et questions fréquentes
- S’ajoute à l’écran d’accueil d’un téléphone et s’ouvre comme une application (avec internet)
- Invitations et mot de passe oublié par e-mail, parcours de première configuration
- Écritures en partie double, export FEC, journal, grand livre, balance, résultat provisoire
- Reprise de dépenses depuis un export CSV, avec rapprochement bancaire facultatif (Réglages)
- Sauvegardes chiffrées et restauration
- Rôles : administrateur, saisie, lecture, cabinet comptable, salarié

Ce logiciel ne produit pas de bilan et ne remplace pas un cabinet comptable.

Limites connues : un seul compte bancaire courant (512) est géré pour le rapprochement ; un paiement
partiel ou en plusieurs fois ne se rapproche pas encore avec plusieurs opérations bancaires.
Voir [docs/accounting.md](docs/accounting.md) pour ce qui reste à faire valider.

## Sommaire

- [Installation locale](#installation-locale)
- [Installation sur un serveur](#installation-sur-un-serveur)
- [Variables d’environnement](#variables-denvironnement)
- [Après l’installation](#après-linstallation)
- [Sauvegardes et mises à jour](#sauvegardes-et-mises-à-jour)
- [En cas de problème](#en-cas-de-problème)

## Installation locale

Pour essayer ou développer. Récupérer le code (il faut Git) :

```bash
git clone https://github.com/jperidy/asso-compta.git
cd asso-compta
```

### Avec Docker (recommandé)

Il faut Docker avec Docker Compose.

```bash
docker compose up
```

Le premier démarrage est plus long (téléchargement des images et des dépendances). L’application se
recharge à chaque modification du code.

| Service                                    | Adresse               |
| ------------------------------------------ | --------------------- |
| Application                                | http://localhost:8080 |
| E-mails envoyés (simulés, Mailpit)         | http://localhost:8025 |
| Console S3 (AIStor, profil `s3` seulement) | http://localhost:9001 |

- Pour tester les e-mails : dans l’application, Réglages, E-mail, serveur `mail`, port `1025`, sans
  identifiant. Les envois groupés (Communication) partent toujours vers Mailpit (`MAIL_SINK`), jamais dehors.
- Port 8080 déjà pris : `APP_PORT=8090 docker compose up`.
- Après l’ajout d’une migration de base : `docker compose restart app`.
- Arrêter : `docker compose down`. **Effacer aussi la base et les fichiers** :
  `docker compose down -v`.

Stockage S3 (facultatif, licence AIStor nécessaire) : placer la licence dans `minio.license` (ignoré
par git), puis créer un fichier `.env` contenant :

```
STORAGE_DRIVER=s3
COMPOSE_PROFILES=s3
```

### Sans Docker

Il faut Node.js 24 (version de référence dans [.nvmrc](.nvmrc), `nvm install` l’installe).

```bash
cp .env.example .env
```

Dans `.env`, renseigner `BACKUP_PASSPHRASE` (16 caractères au moins), puis :

```bash
npm ci
npm run db:generate
npm run db:deploy
npm run dev
```

L’application est sur http://localhost:5173.

### Essai proche d’o2switch

```bash
docker compose -f docker-compose.o2switch.yml up --build
```

Version construite, servie par Apache et Passenger sous AlmaLinux 8 avec 1 Go de mémoire, sur
http://localhost:8080. Les limites réelles de l’hébergeur ne sont pas reproduites.

## Choisir la base de données

Au choix à l’installation, par la variable `DATABASE_URL` :

- **SQLite** (`file:/chemin/app.sqlite`) : un fichier, rien à créer ;
- **MySQL ou MariaDB** (`mysql://utilisateur:motdepasse@serveur:3306/base`) : créer d’abord la base
  et l’utilisateur ; essayé avec MariaDB 10.6.

`npm run setup` pose la question, écrit `.env` et crée les tables. On peut changer plus tard : faire
une sauvegarde, changer `DATABASE_URL`, créer les tables, puis restaurer.

## Installation sur un serveur

| Vous avez                                      | Suivez                                                          | État                                       |
| ---------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------ |
| Un hébergement mutualisé cPanel, dont o2switch | [Hébergement mutualisé](#hébergement-mutualisé-o2switch-cpanel) | première installation réussie sur o2switch |
| Un serveur Linux (VPS ou dédié)                | [Serveur Linux](#serveur-linux-vps-ou-serveur-dédié)            | **pas encore essayé** sur un vrai serveur  |

Dans tous les cas :

- l’application doit être servie en **HTTPS** ;
- préparer une phrase secrète pour `BACKUP_PASSPHRASE` (16 caractères au moins, par exemple
  `openssl rand -hex 32`) et la conserver **hors du serveur** : sans elle, les sauvegardes sont
  illisibles ;
- ouvrir l’application et créer le compte administrateur **aussitôt** : tant qu’aucun compte
  n’existe, la page d’installation est ouverte à tous.

### Hébergement mutualisé o2switch (cPanel)

Rien à construire : un script télécharge la dernière
[version publiée](https://github.com/jperidy/asso-compta/releases), vérifie sa signature et
l’installe. Il faut un hébergement cPanel avec « Setup Node.js App » en **Node.js 24**, sur un
serveur Linux x86_64 (glibc 2.28 ou plus récente), et un accès SSH.

Dans les exemples, `COMPTE` est votre identifiant cPanel et `compta.exemple.org` l’adresse choisie.

**1. L’adresse.** Dans cPanel, créer le sous-domaine et activer son certificat HTTPS. L’adresse doit
répondre en HTTPS avant l’installation, sinon le script annule celle-ci.

**2. La base de données.** Dans « Bases de données MySQL », créer une base et un utilisateur, puis
donner à cet utilisateur tous les droits sur la base. Relever les noms exacts : cPanel les préfixe
de votre identifiant. Choisir un mot de passe long fait de lettres et de chiffres : les autres
caractères doivent être encodés dans une adresse (`@` devient `%40`, par exemple).
([MySQL chez o2switch](https://faq.o2switch.fr/cpanel/bases-de-donnees/mysql/))

**3. L’application.** Dans « Setup Node.js App » > « Create Application » :
([les applications Node.js chez o2switch](https://faq.o2switch.fr/cpanel/logiciels/hebergement-nodejs-multi-version/))

| Champ                    | Valeur                                                   |
| ------------------------ | -------------------------------------------------------- |
| Node.js version          | 24                                                       |
| Application mode         | Production                                               |
| Application root         | `asso-compta` (**en dehors** du dossier du sous-domaine) |
| Application URL          | le sous-domaine                                          |
| Application startup file | `app.cjs`                                                |

Avec « Add Variable », ajouter puis enregistrer :

| Variable            | Valeur                                               |
| ------------------- | ---------------------------------------------------- |
| `DATABASE_URL`      | `mysql://UTILISATEUR:MOTDEPASSE@localhost:3306/BASE` |
| `DATA_DIR`          | `/home/COMPTE/asso-compta/data`                      |
| `STORAGE_DRIVER`    | `s3` ou `google-drive` (conseillé), sinon `local`    |
| `BACKUP_PASSPHRASE` | la phrase secrète                                    |
| `ORIGIN`            | `https://compta.exemple.org` (sans `/` final)        |
| `BODY_SIZE_LIMIT`   | `50M`                                                |

Choisir le stockage **maintenant**, car le changer ensuite ne déplace pas les fichiers : un
compartiment S3 ou un dossier Google Drive, avec les variables décrites dans
[Stockage des fichiers](docs/DEX.md#stockage-des-fichiers).

Ne pas cliquer sur « Run NPM Install » : les dépendances sont fournies par la version publiée.

**4. L’installation.** Autoriser son adresse IP avec l’outil cPanel « Autorisation SSH »
([connexion SSH chez o2switch](https://faq.o2switch.fr/guides/webmastering/connexion-ssh/)), se
connecter, puis :

```bash
curl -fsSLO https://github.com/jperidy/asso-compta/releases/latest/download/install.sh
bash install.sh asso-compta https://compta.exemple.org
```

Les deux arguments sont l’« Application root » et l’adresse publique. Le script lit la base dans les
variables saisies à l’étape 3 et se termine par « Version … installée ».

**5. Le fichier de log.** Toujours en SSH, choisir où l’application écrit ses erreurs. L’interface
d’o2switch ne propose pas ce réglage, la ligne de commande oui :

```bash
mkdir -p ~/logs
cloudlinux-selector set --json --interpreter nodejs --app-root asso-compta \
  --passenger-log-file "$HOME/logs/asso-compta.log"
cloudlinux-selector restart --json --interpreter nodejs --app-root asso-compta
```

Pour le lire : `tail -n 100 ~/logs/asso-compta.log`. Seules les erreurs survenues après ce réglage y
figurent. Rien ne limite sa taille : voir
[Taille du fichier de log](docs/DEX.md#taille-du-fichier-de-log).

**6.** Ouvrir l’adresse et créer le compte administrateur.

Sans version publiée utilisable (copie modifiée du logiciel, autre processeur), voir
[Installer sans version publiée](docs/DEX.md#installer-sans-version-publiée).

### Serveur Linux (VPS ou serveur dédié)

Il faut Node.js 24, Git et un serveur web qui gère HTTPS. Dans cet exemple, l’application est placée
dans `/srv/asso-compta` et appartient à un utilisateur système `asso`.

1. Construire :

   ```bash
   git clone https://github.com/jperidy/asso-compta.git /srv/asso-compta
   cd /srv/asso-compta
   npm ci
   npm run build
   npm prune --omit=dev
   ```

   Si `npm ci` échoue en compilant `better-sqlite3`, installer un compilateur C++ récent, `make` et
   Python 3 (voir [docker/Dockerfile](docker/Dockerfile)).

2. Créer `/srv/asso-compta/.env`, lisible par le seul utilisateur `asso` (`chmod 600`) :

   ```
   DATA_DIR=/srv/asso-compta/data
   DATABASE_URL=mysql://UTILISATEUR:MOTDEPASSE@127.0.0.1:3306/BASE
   # s3 ou google-drive conseillé, voir docs/DEX.md
   STORAGE_DRIVER=local
   BACKUP_PASSPHRASE=votre-phrase-secrete
   ORIGIN=https://compta.exemple.org
   BODY_SIZE_LIMIT=50M
   HOST=127.0.0.1
   PORT=3000
   ```

3. Créer les tables, depuis `/srv/asso-compta` avec l’utilisateur `asso` (la commande lit `.env`) :

   ```bash
   npx prisma migrate deploy
   ```

4. Lancer l’application comme service, par exemple dans `/etc/systemd/system/asso-compta.service`
   (adapter le chemin de `node`, donné par `which node`) :

   ```ini
   [Unit]
   Description=asso-compta
   After=network.target

   [Service]
   User=asso
   WorkingDirectory=/srv/asso-compta
   EnvironmentFile=/srv/asso-compta/.env
   ExecStart=/usr/bin/node build
   Restart=on-failure

   [Install]
   WantedBy=multi-user.target
   ```

   ```bash
   sudo systemctl daemon-reload
   sudo systemctl enable --now asso-compta
   ```

5. Placer un proxy HTTPS devant le port 3000. Avec [Caddy](https://caddyserver.com), qui gère le
   certificat, le `Caddyfile` tient en trois lignes :

   ```
   compta.exemple.org {
   	reverse_proxy 127.0.0.1:3000
   }
   ```

   Avec nginx, penser à `client_max_body_size 50m;`.

Les fichiers `docker-compose*.yml` servent au développement et aux essais : ils ne sont pas prévus
pour la production.

## Variables d’environnement

| Variable            | Rôle                                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------ |
| `DATA_DIR`          | Dossier des données (justificatifs en mode local, sauvegardes)                                         |
| `DATABASE_URL`      | `file:/chemin/app.sqlite` ou `mysql://utilisateur:motdepasse@serveur:3306/base`                        |
| `STORAGE_DRIVER`    | Stockage des fichiers : `local`, `s3` ou `google-drive`                                                |
| `S3_*`              | Adresse, compartiment, région et clés S3                                                               |
| `GOOGLE_*`          | Accès Google Drive, voir [Stockage des fichiers](docs/DEX.md#stockage-des-fichiers)                    |
| `BACKUP_PASSPHRASE` | Chiffre les sauvegardes et le mot de passe SMTP, 16 caractères au moins                                |
| `MAINTAINER_EMAIL`  | Facultatif : destinataire du rapport de contrôle des données, envoyé avec l’accord de l’administrateur |
| `ORIGIN`            | Adresse publique exacte, utilisée aussi dans les liens envoyés par e-mail                              |
| `BODY_SIZE_LIMIT`   | Taille maximale d’un envoi (512 Ko sans ce réglage) ; doit couvrir les sauvegardes aussi               |

La liste complète des noms est dans [.env.example](.env.example). Ne jamais versionner `.env`.
Changer de mode de stockage ne déplace pas les fichiers existants.

## Après l’installation

1. Créer le compte administrateur.
2. Suivre le parcours de première configuration (association, mentions des documents ; logo, e-mail
   et numérotation peuvent attendre).
3. Réglages > E-mail : renseigner le serveur SMTP, nécessaire aux invitations et au mot de passe
   oublié.
4. Réglages > Utilisateurs : inviter les autres personnes.

Pour transférer une installation existante (par exemple du poste local vers le serveur), faire une
sauvegarde, utiliser la même `BACKUP_PASSPHRASE` des deux côtés, puis la restaurer, avec la même
version de l’application des deux côtés. La restauration remplace les données. Par défaut les
comptes de l’installation d’arrivée sont conservés ; décocher « Garder les comptes actuels » pour
reprendre ceux de la sauvegarde. Avec un stockage `s3`
ou `google-drive`, les justificatifs ne sont pas dans la sauvegarde ; une restauration ne les envoie
pas non plus d’un stockage vers un autre.

Sans sauvegarde, Réglages > Reprise de données accepte des fichiers CSV séparés par `;`, reconnus à
leurs colonnes (dates `AAAA-MM-JJ`) :

| Contenu         | Colonnes                                                                                                      |
| --------------- | ------------------------------------------------------------------------------------------------------------- |
| Postes          | Poste, Groupe, Rôle (libellé du compte de résultat), Prévision                                                |
| Historique      | Compte, Date, Date opération, Montant, Libellé, Poste                                                         |
| Règles          | Texte (`*` = texte libre), Poste, Nature (catégorie, compte ou vide), Montant minimum                         |
| Budget          | Année, Poste, Montant, Réalisé (chiffre des comptes, pour les amortissements)                                 |
| Investissements | Famille, Désignation, Nature, Année, Trimestre, Quantité, Prix unitaire, Financement, Durée, Priorité, Validé |

Les relevés bancaires s’importent ensuite dans le menu « Banque », au format OFX. Les banques ne
donnent souvent accès qu’à quelques mois : prévoir un import mensuel.

## Tests

```bash
npm run verify                      # sur SQLite
npm run build && npm run test:e2e
docker compose up -d db             # puis les mêmes tests sur MariaDB
TEST_DATABASE_URL=mysql://root:app@127.0.0.1:3307/app npm test
```

## Sauvegardes et mises à jour

L’application fait une sauvegarde par jour d’utilisation et garde les 30 dernières
(Réglages > Sauvegardes). Avec un stockage `local`, elles restent sur le serveur : **en télécharger
régulièrement une copie ailleurs**.

### Être prévenu d’une nouvelle version

La page Réglages l’annonce aux administrateurs, avec les commandes à lancer. Elle interroge GitHub au
plus une fois par jour, ou quand on clique « Vérifier les mises à jour », sans rien transmettre sur
l’association (`UPDATE_CHECK=off` pour l’empêcher).
Pour recevoir aussi un e-mail, sur la [page du projet](https://github.com/jperidy/asso-compta) avec un
compte GitHub : « Watch » > « Custom » > « Releases ».

### Mettre à jour

Faire d’abord une sauvegarde dans l’application, puis :

- **cPanel / o2switch, depuis l’application** (installée en 0.1.6 ou plus) : Réglages > « Mettre à
  jour », puis ressaisir son mot de passe. La page suit l’installation jusqu’au bout.
- **cPanel / o2switch, au terminal** : les deux commandes de l’installation (étape 4). Le script sauvegarde la
  base et `data/`, met à jour et redémarre ; voir
  [ce qu’il fait et comment revenir en arrière](docs/DEX.md#le-script-installsh).
- **Serveur Linux** : `sudo systemctl stop asso-compta`, puis `git pull`, `npm ci`,
  `npm run build`, `npm prune --omit=dev`, `npx prisma migrate deploy`, et
  `sudo systemctl start asso-compta`.

Pour publier une nouvelle version, voir
[Publier une version](docs/DEX.md#publier-une-version).

## En cas de problème

| Symptôme                                         | À vérifier                                                                                       |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| Erreur 503 ou application non lancée             | Le [fichier de log](#hébergement-mutualisé-o2switch-cpanel) (ou `journalctl -u asso-compta`)     |
| L’envoi d’un fichier échoue                      | `BODY_SIZE_LIMIT`, et la limite du proxy                                                         |
| Les formulaires sont refusés                     | `ORIGIN` doit correspondre à l’adresse affichée par le navigateur                                |
| Les liens reçus par e-mail sont faux             | `ORIGIN`                                                                                         |
| Erreur sur une table ou une colonne              | Les migrations n’ont pas été appliquées (`prisma migrate deploy`)                                |
| `install.sh` : `DATABASE_URL` introuvable        | La variable est-elle enregistrée dans « Setup Node.js App », sous la même « Application root » ? |
| `install.sh` : « L’application répond … »        | Le sous-domaine répond-il en HTTPS ? Lire le fichier de log (étape 5)                            |
| `install.sh` : la sauvegarde de la base a échoué | Nom, utilisateur, mot de passe et droits de la base dans `DATABASE_URL`                          |

## Documentation

| Document                                           | Contenu                                                                              |
| -------------------------------------------------- | ------------------------------------------------------------------------------------ |
| [docs/DAT.md](docs/DAT.md)                         | Dossier d’architecture technique : composants, données, flux, sécurité               |
| [docs/DEX.md](docs/DEX.md)                         | Dossier d’exploitation : stockage, publication, mises à jour, sauvegardes, incidents |
| [CONTRIBUTING.md](CONTRIBUTING.md)                 | Branches, boucle de travail, avant une pull request                                  |
| [docs/DETTE-TECHNIQUE.md](docs/DETTE-TECHNIQUE.md) | Écarts connus et ce qui les lève                                                     |
| [docs/adr/](docs/adr/)                             | Décisions d’architecture                                                             |
| [docs/accounting.md](docs/accounting.md)           | Règles comptables et sources                                                         |
| [docs/journeys.md](docs/journeys.md)               | Parcours utilisateur                                                                 |
| [docs/parcours-cibles.md](docs/parcours-cibles.md) | Parcours visés                                                                       |
| [docs/accessibility.md](docs/accessibility.md)     | Accessibilité                                                                        |
| [docs/notifications.md](docs/notifications.md)     | Notifications envisagées                                                             |
| [CLAUDE.md](CLAUDE.md)                             | Consignes de l’agent de développement                                                |

Licence [AGPL-3.0-or-later](LICENSE).
