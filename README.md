# asso-compta

Gestion des factures, devis et écritures pour les associations non soumises à la TVA.

- Banque : import OFX, soldes et courbe de trésorerie, rapprochement, règles de classement
- Budget de trésorerie, comparaison avec l’année précédente, plan d’investissement
- Reprise d’un historique tenu dans un tableur, par fichiers CSV
- Dépenses et justificatifs, notes de frais, aide au choix de la catégorie
- Devis, factures, avoirs, PDF, contrôle du prix minimum
- Tableau de bord et liste « À faire »
- Invitations et mot de passe oublié par e-mail, parcours de première configuration
- Écritures en partie double, export FEC, journal, grand livre, balance, résultat provisoire
- Reprise de dépenses depuis un export CSV, avec rapprochement bancaire facultatif (Réglages)
- Sauvegardes chiffrées et restauration
- Rôles : administrateur, saisie, lecture

Ce logiciel ne produit pas de bilan et ne remplace pas un cabinet comptable.
Voir [docs/accounting.md](docs/accounting.md) pour ce qui reste à faire valider.

## Sommaire

- [Installation locale](#installation-locale)
- [Installation sur un serveur](#installation-sur-un-serveur)
- [Variables d’environnement](#variables-denvironnement)
- [Après l’installation](#après-linstallation)
- [Sauvegardes et mises à jour](#sauvegardes-et-mises-à-jour)
- [En cas de problème](#en-cas-de-problème)

## Installation locale

Récupérer le code (il faut Git et un accès au dépôt) :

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
  identifiant.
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

L’application est sur http://localhost:5173. `npm run db:deploy` ne
lit pas `.env` : si vous changez `DATABASE_URL`, exportez-la aussi dans le terminal.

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

> **Aucune de ces procédures n’a encore été exécutée sur un vrai serveur.** Les commandes
> principales ont été essayées dans des conteneurs ; ce qui dépend de l’hébergeur (cPanel, HTTPS,
> proxy, service système) reste à valider.

Dans tous les cas :

- l’application doit être servie en **HTTPS** ;
- préparer une phrase secrète pour `BACKUP_PASSPHRASE` (par exemple `openssl rand -hex 32`) et la
  conserver **hors du serveur** : sans elle, les sauvegardes sont illisibles ;
- ouvrir l’application et créer le compte administrateur **aussitôt** : tant qu’aucun compte
  n’existe, la page d’installation est ouverte à tous.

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
   STORAGE_DRIVER=local
   BACKUP_PASSPHRASE=votre-phrase-secrete
   ORIGIN=https://compta.exemple.org
   BODY_SIZE_LIMIT=50M
   HOST=127.0.0.1
   PORT=3000
   ```

3. Créer la base, avec l’utilisateur `asso` :

   ```bash
   DATABASE_URL=mysql://UTILISATEUR:MOTDEPASSE@127.0.0.1:3306/BASE npx prisma migrate deploy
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

### Hébergement mutualisé o2switch (cPanel)

Dès qu'une version est publiée, les étapes 1, 4 et 5 sont remplacées par le script
[`install.sh`](docs/deployment.md#installer-ou-mettre-à-jour-avec-installsh-o2switch).

o2switch propose [MySQL](https://faq.o2switch.fr/cpanel/bases-de-donnees/mysql/) (sa FAQ cite
MariaDB 10.6) ; SQLite fonctionne aussi.

o2switch bloque par défaut les compilateurs, et une dépendance (`better-sqlite3`) doit être
compilée. On construit donc **sur son poste** (Docker, processeur x86_64), puis on
transfère le résultat. Références : FAQ o2switch sur
[les applications Node.js](https://faq.o2switch.fr/cpanel/logiciels/hebergement-nodejs-multi-version/)
et sur [la connexion SSH](https://faq.o2switch.fr/guides/webmastering/connexion-ssh/).

1. **Sur son poste**, à la racine du projet, préparer les deux archives :

   ```bash
   docker compose -f docker-compose.o2switch.yml build
   mkdir -p ~/asso-compta-livraison
   docker run --rm asso-compta-o2switch-app \
     tar -C /home/app/application -czf - package.json app.cjs prisma.config.mjs build prisma \
     > ~/asso-compta-livraison/app.tar.gz
   docker run --rm asso-compta-o2switch-app \
     tar -C /home/app/application/node_modules -czf - . \
     > ~/asso-compta-livraison/node_modules.tar.gz
   ```

2. **Dans cPanel**, créer le sous-domaine (par exemple `compta.exemple.org`) et activer son
   certificat HTTPS.

3. **Dans cPanel, « Bases de données MySQL » (inutile avec SQLite)**, créer une base, un utilisateur et lui donner
   tous les droits sur la base. Relever les noms exacts (cPanel les préfixe de votre identifiant). Puis
   **« Setup Node.js App » > « Create Application »** :

   | Champ                    | Valeur                                                   |
   | ------------------------ | -------------------------------------------------------- |
   | Node.js version          | 24                                                       |
   | Application mode         | Production                                               |
   | Application root         | `asso-compta` (**en dehors** du dossier du sous-domaine) |
   | Application URL          | le sous-domaine                                          |
   | Application startup file | `app.cjs`                                                |
   | Passenger log file       | un fichier de log, utile en cas d’erreur                 |

   Avec « Add Variable », ajouter les variables suivantes (remplacer `COMPTE` par l’identifiant
   cPanel) :

   | Variable            | Valeur                                               |
   | ------------------- | ---------------------------------------------------- |
   | `DATA_DIR`          | `/home/COMPTE/asso-compta/data`                      |
   | `DATABASE_URL`      | `mysql://UTILISATEUR:MOTDEPASSE@localhost:3306/BASE` |
   | `STORAGE_DRIVER`    | `local`                                              |
   | `BACKUP_PASSPHRASE` | la phrase secrète                                    |
   | `ORIGIN`            | `https://compta.exemple.org`                         |
   | `BODY_SIZE_LIMIT`   | `50M`                                                |

4. **Ouvrir l’accès SSH** : autoriser son adresse IP avec l’outil cPanel « Autorisation SSH », puis
   transférer les archives :

   ```bash
   scp ~/asso-compta-livraison/*.tar.gz COMPTE@SERVEUR.o2switch.net:
   ```

5. **En SSH**, entrer dans l’environnement Node avec la commande `source …` affichée par cPanel en
   haut de la fiche de l’application, puis :

   ```bash
   cd ~/asso-compta
   tar -xzf ~/app.tar.gz
   ls -ld node_modules   # doit être un lien vers ~/nodevenv/…
   tar -xzf ~/node_modules.tar.gz -C "$(readlink -f node_modules)"
   DATABASE_URL="mysql://UTILISATEUR:MOTDEPASSE@localhost:3306/BASE" npx prisma migrate deploy
   ```

   **Ne pas lancer l’installation npm** (ni depuis cPanel, ni en SSH) : elle tenterait de compiler.
   Ne pas créer de vrai dossier `node_modules` dans `asso-compta`. Si le lien n’existe pas, s’arrêter
   là : ce cas n’est pas couvert par cette procédure.

6. **Dans cPanel**, cliquer sur « Restart », ouvrir l’adresse du sous-domaine et créer aussitôt le
   compte administrateur.

## Variables d’environnement

| Variable            | Rôle                                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------ |
| `DATA_DIR`          | Dossier des données (justificatifs en mode local, sauvegardes)                                         |
| `DATABASE_URL`      | `file:/chemin/app.sqlite` ou `mysql://utilisateur:motdepasse@serveur:3306/base`                        |
| `STORAGE_DRIVER`    | Stockage des fichiers : `local`, `s3` ou `google-drive`                                                |
| `S3_*`              | Adresse, compartiment, région et clés S3                                                               |
| `GOOGLE_*`          | Accès Google Drive, voir [docs/deployment.md](docs/deployment.md)                                      |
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
sauvegarde, utiliser la même `BACKUP_PASSPHRASE` des deux côtés, puis la restaurer. Avec un stockage
`s3` ou `google-drive`, les justificatifs ne sont pas dans la sauvegarde.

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

Les sauvegardes se font dans Réglages > Sauvegardes. **Elles ne sont pas automatisées** : en lancer
régulièrement et en télécharger une copie hors du serveur.

Avant une mise à jour, faire une sauvegarde, puis :

- **Serveur Linux** : `sudo systemctl stop asso-compta`, puis `git pull`, `npm ci`, `npm run build`,
  `npm prune --omit=dev`, la commande `prisma migrate deploy` ci-dessus, et
  `sudo systemctl start asso-compta`.
- **o2switch** : reconstruire et transférer les archives, « Stop App », supprimer `build`, `prisma`
  et le contenu de `node_modules` (**jamais `data`**), refaire l’étape 5, puis « Restart ».

Pour publier une nouvelle version, voir
[Publier une version](docs/deployment.md#publier-une-version).

## En cas de problème

| Symptôme                             | À vérifier                                                         |
| ------------------------------------ | ------------------------------------------------------------------ |
| Erreur 503 ou application non lancée | Le fichier « Passenger log file » (ou `journalctl -u asso-compta`) |
| L’envoi d’un fichier échoue          | `BODY_SIZE_LIMIT`, et la limite du proxy                           |
| Les formulaires sont refusés         | `ORIGIN` doit correspondre à l’adresse affichée par le navigateur  |
| Les liens reçus par e-mail sont faux | `ORIGIN`                                                           |
| Erreur sur une table ou une colonne  | Les migrations n’ont pas été appliquées (`prisma migrate deploy`)  |

## Documentation

[Architecture](docs/architecture.md), [comptabilité](docs/accounting.md),
[accessibilité](docs/accessibility.md), [parcours](docs/journeys.md),
[exploitation](docs/deployment.md).

Licence [AGPL-3.0-or-later](LICENSE).
