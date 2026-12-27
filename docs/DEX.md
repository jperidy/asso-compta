# DEX : dossier d’exploitation

Pour la personne qui héberge l’application : variables, stockage, publication, mises à jour,
sauvegardes, incidents. L’installation pas à pas est dans le
[README](../README.md#installation-sur-un-serveur), l’architecture dans [DAT.md](DAT.md). État : une
première installation a réussi sur o2switch avec `install.sh`, et les sauvegardes ont été essayées
avec succès ; une mise à jour par ce script et le serveur Linux restent à valider.

## Variables

Voir `.env.example`. `BACKUP_PASSPHRASE` : 16 caractères au moins, à conserver dans le gestionnaire
de mots de passe, sinon les sauvegardes sont illisibles. `ORIGIN` : adresse publique exacte.
`BODY_SIZE_LIMIT` : obligatoire (la valeur par défaut, 512 Ko, refuse la plupart des fichiers) ; il
doit aussi couvrir la taille des sauvegardes à restaurer.

## Stockage des fichiers

Les justificatifs peuvent être gardés sur le serveur (`local`) ou à l’extérieur. **Sur un serveur,
choisir un stockage extérieur : S3 (le plus simple à configurer) ou Google Drive.** Les justificatifs
et une copie de chaque sauvegarde survivent alors à la perte de l’hébergement. `local` convient pour
essayer.

À savoir avant de choisir :

- **choisir dès l’installation** : changer de mode ne déplace pas les fichiers déjà déposés, qui
  deviennent illisibles dans l’application ;
- les sauvegardes conservées (sur le serveur et à l’extérieur) ne contiennent pas les
  justificatifs : ne jamais les supprimer chez le fournisseur. Seul le fichier téléchargé depuis
  Réglages > Sauvegardes les embarque ;
- les sauvegardes envoyées à l’extérieur ne sont jamais effacées par l’application (seules les
  30 dernières restent sur le serveur).

Les variables se saisissent au même endroit que les autres (cPanel : « Setup Node.js App » ; serveur
Linux : `.env`), puis il faut redémarrer l’application.

### S3

Tout fournisseur compatible S3 (par exemple Scaleway, OVHcloud, Amazon).

1. Créer un compartiment (« bucket ») **privé**, de préférence dans l’Union européenne.
2. Créer une clé d’accès autorisée à lire et écrire dans ce compartiment, et si possible rien d’autre.
   Noter la clé et son secret, qui n’est souvent affiché qu’une fois.
3. Renseigner :

| Variable               | Valeur                                                 |
| ---------------------- | ------------------------------------------------------ |
| `STORAGE_DRIVER`       | `s3`                                                   |
| `S3_ENDPOINT`          | adresse S3 du fournisseur, sans le nom du compartiment |
| `S3_REGION`            | région du compartiment                                 |
| `S3_BUCKET`            | nom du compartiment                                    |
| `S3_ACCESS_KEY_ID`     | clé d’accès                                            |
| `S3_SECRET_ACCESS_KEY` | secret de la clé                                       |

Exemple chez Scaleway, région de Paris : `S3_ENDPOINT=https://s3.fr-par.scw.cloud`,
`S3_REGION=fr-par`. L’application adresse les fichiers sous la forme `ADRESSE/compartiment/fichier`.
Avec Scaleway, choisir à la création de la clé le projet qui contient le compartiment.

### Google Drive

Compter un quart d’heure. L’application n’a accès **qu’aux fichiers qu’elle crée** (droit
`drive.file`) : le dossier de destination doit donc être créé avec ses identifiants (étape 6), et non
à la main dans Drive. Utiliser de préférence un compte Google de l’association : les fichiers lui
appartiennent et occupent son quota.

Dans la [console Google Cloud](https://console.cloud.google.com), connecté avec ce compte :

1. « IAM & Admin » > « Create a Project ».
2. « APIs & Services » > « Library » > « Google Drive API » > « Enable ».
3. « Google Auth platform » : renseigner le nom de l’application et l’adresse de contact, choisir
   « External ». Puis, dans « Audience », cliquer sur **« Publish app »**. Resté en « Testing », le
   jeton expire au bout de **7 jours** et le stockage cesse de fonctionner. Le droit `drive.file` est
   classé « non-sensitive » par Google.
4. « Google Auth platform » > « Clients » > « Create Client » : type **Web application**, ajouter
   l’URI de redirection `https://developers.google.com/oauthplayground`. Noter le « Client ID » et le
   « Client secret ».

Dans l’[OAuth 2.0 Playground](https://developers.google.com/oauthplayground/) :

5. Roue dentée : cocher « Use your own OAuth credentials », saisir les deux valeurs, « Access type »
   sur « Offline ». À l’étape 1, saisir le droit `https://www.googleapis.com/auth/drive.file`, puis
   « Authorize APIs » et accepter. À l’étape 2, « Exchange authorization code for tokens » : noter le
   **Refresh token** et l’« Access token » (valable peu de temps).
6. Créer le dossier, depuis un terminal, en remplaçant `ACCESS_TOKEN` :

   ```bash
   curl -X POST 'https://www.googleapis.com/drive/v3/files?fields=id' \
     -H 'Authorization: Bearer ACCESS_TOKEN' \
     -H 'Content-Type: application/json' \
     -d '{"name":"asso-compta","mimeType":"application/vnd.google-apps.folder"}'
   ```

   La réponse donne l’identifiant du dossier (`id`).

7. Renseigner :

| Variable                 | Valeur                 |
| ------------------------ | ---------------------- |
| `STORAGE_DRIVER`         | `google-drive`         |
| `GOOGLE_CLIENT_ID`       | « Client ID »          |
| `GOOGLE_CLIENT_SECRET`   | « Client secret »      |
| `GOOGLE_REFRESH_TOKEN`   | « Refresh token »      |
| `GOOGLE_DRIVE_FOLDER_ID` | identifiant du dossier |

Retirer ensuite l’URI du Playground des « Clients » en laissant au moins une autre adresse (celle de
l’application, par exemple). Le jeton cesse aussi de fonctionner si l’accès est révoqué dans le
compte Google ou s’il ne sert pas pendant six mois.

### Vérifier

Réglages > Sauvegardes > « Sauvegarder maintenant », puis constater que le fichier `.bak` est bien
apparu dans le compartiment ou le dossier. Ajouter ensuite un justificatif à une dépense et le
rouvrir.

**Ni S3 ni Google Drive n’ont encore été essayés avec un vrai compte** par ce projet : les étapes
suivent la documentation des fournisseurs, dont les menus peuvent changer. Sources :
[droits Drive](https://developers.google.com/workspace/drive/api/guides/api-specific-auth),
[durée des jetons](https://developers.google.com/identity/protocols/oauth2),
[Playground](https://developers.google.com/admob/api/v1/how-tos/playground),
[dossiers Drive](https://developers.google.com/workspace/drive/api/guides/folder),
[clés Scaleway](https://www.scaleway.com/en/docs/iam/api-cli/using-api-key-object-storage/).

## Intégration continue

| Déclencheur                     | Ce qui tourne                                                                                     |
| ------------------------------- | ------------------------------------------------------------------------------------------------- |
| `push` sur `main`, pull request | `ci.yml` : lint, types, tests avec couverture, tests sur MariaDB 10.6, parcours navigateur, image |
| tag `v*`                        | `release.yml` : la CI, puis construction sur AlmaLinux 8, signature et publication                |

## E-mail et liens

`ORIGIN` doit être l’adresse publique exacte : elle sert à construire les liens d’invitation et de
réinitialisation. Le serveur SMTP se configure dans l’application ; son mot de passe est chiffré
avec `BACKUP_PASSPHRASE`, à ne donc pas changer sans le ressaisir.

### Résumé de la semaine et vacances scolaires

Module « Actions et événements » :

- le résumé part le lundi dès 7 h par la tâche `/rappels/courriels`. Sans elle, la tâche `/rappels/soir` l’envoie le lundi
  soir. Sans aucune des deux, il ne part pas ;
- la tâche du soir relit aussi le calendrier scolaire une fois par mois. Réglages > Vacances scolaires montre la date de la
  dernière lecture, l’erreur éventuelle, et permet de relire tout de suite. En cas de panne, les dates connues restent ;
- `SCHOOL_CALENDAR_URL` change l’adresse lue ; `off` coupe cet appel ;
- à la mise à jour d’une installation existante, le module arrive désactivé : Réglages > Modules.

### Courriels en masse

Les envois groupés partent par le profil SMTP de l’application, à la cadence réglée dans
Réglages, Communication (valeurs prudentes par défaut : 150 messages par heure, 600 par jour ; à
ajuster à la limite de l’hébergeur). L’envoi avance quand la page de suivi est ouverte, et
sinon par une tâche planifiée qui appelle `/rappels/courriels` avec le jeton affiché dans ces
réglages (le même que pour les rappels du soir), par exemple toutes les cinq minutes.

| Variable         | Rôle                                                                                                                                                                              |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MAIL_SINK`      | Développement : `hôte:port` d’un récepteur SMTP (Mailpit, `mail:1025` dans `docker compose`). Tout part là, jamais dehors. Hors production, un envoi groupé est refusé sans elle. |
| `MAIL_ONE_CLICK` | `on` annonce la désinscription en un clic (RFC 8058). À ne mettre que derrière un relais qui ajoute un en-tête `Origin` aux `POST /desinscription/<clé>`.                         |

L’adresse d’expédition se choisit message par message parmi celles de Réglages, Communication
(`MailSender`, une par défaut ; la première reprend l’adresse des réglages E-mail à la mise à jour).
Toutes passent par le même serveur SMTP. Une adresse dont le mot de passe est enregistré s’y connecte avec sa propre boîte ;
les autres utilisent le compte des réglages E-mail, et le serveur doit accepter d’écrire en leur nom.

Réglages, Communication, « Contrôler le domaine d’envoi » interroge le DNS public (SPF, DKIM avec les sélecteurs usuels, DMARC, MX) pour chaque domaine d’expédition et dit quoi corriger ; les règles sont dans
[mail-domain.ts](../src/lib/domain/mail-domain.ts). Un DKIM à sélecteur inhabituel n’est pas détectable.

Côté domaine d’envoi, publiez SPF, DKIM et DMARC pour chaque adresse d’expédition ; le test d’envoi
sert aussi à voir si le message arrive en boîte principale.

## Publier une version

Une seule fois, créer la paire de clés de signature :

```bash
openssl genpkey -algorithm ed25519 -out ~/asso-compta-signing.key
openssl pkey -in ~/asso-compta-signing.key -pubout -out tools/release/signing.pub
```

La clé privée reste **hors du dépôt**. Versionner `signing.pub`. Copier `asso-compta-signing.key` dans le secret GitHub Actions `RELEASE_SIGNING_KEY`,
en garder une copie dans le gestionnaire de mots de passe, puis supprimer le fichier. Qui détient
cette clé peut installer du code chez toutes les associations ; si elle est perdue, chaque
installation doit remplacer à la main son fichier `release-key.pem`.

À chaque version, depuis `main`, en remplaçant `X.Y.Z` par le nouveau numéro :

1. Vérifier que tout est commité (`git status`) et que la CI du dernier push est verte (onglet
   Actions de GitHub).
2. Changer le numéro de version, commiter et pousser :

   ```bash
   npm version X.Y.Z --no-git-tag-version
   git commit -m "Release X.Y.Z" package.json package-lock.json
   git push
   ```

3. Attendre que la CI de ce commit soit verte, puis poser le tag et le pousser :

   ```bash
   git tag vX.Y.Z
   git push origin vX.Y.Z
   ```

Avant de poser le tag, relire ce que la version change pour les personnes qui utilisent
l’application : le [manuel](../src/lib/domain/manual.ts) (affiché sous « Aide ») doit le décrire.

Pousser le tag déclenche `release.yml`, qui teste, construit sur AlmaLinux 8, signe et publie. Le tag
doit correspondre à la version de `package.json`. Le dépôt doit être public pour que les
installations puissent télécharger sans jeton.

Si la publication échoue, corriger, puis publier sous le numéro suivant : un tag poussé ne se déplace
pas.

## Le script `install.sh`

```bash
curl -fsSLO https://github.com/jperidy/asso-compta/releases/latest/download/install.sh
bash install.sh <Application root> <adresse publique> [version]
```

La même commande installe et met à jour. Dans l’ordre, le script :

1. vérifie la signature de la version avec la clé de la première installation
   (`release-key.pem`) ;
2. lit `DATABASE_URL` dans les variables cPanel de l’application (commande `cloudlinux-selector`), à
   défaut dans un fichier `.env` (`chmod 600`) du dossier de l’application ;
3. sauvegarde la base et le dossier `data/` de l’application dans `~/asso-compta-backups/` (les
   5 dernières). Ces copies **ne sont pas chiffrées** ;
4. remplace le code, applique les migrations, redémarre et vérifie que l’adresse répond.

Si la vérification échoue, il remet le code précédent, **mais pas la base**. Pour la remettre aussi
(MySQL) : vider la base dans phpMyAdmin, puis
`mysql -u UTILISATEUR -p BASE < ~/asso-compta-backups/DATE/database.sql`. Une version plus ancienne
que la version installée est refusée.

Un `DATA_DIR` placé ailleurs que dans le dossier de l’application n’est pas sauvegardé par le script.

### Depuis l’application

Réglages > « Mettre à jour » lance, détaché de l’application, le `install.sh` **inclus dans la
version installée** (donc couvert par sa signature), avec le numéro de la version annoncée. Il reçoit
`DATABASE_URL` et aucun autre secret. Réservé aux administrateurs, mot de passe redemandé. Proposé
seulement si le dossier contient `VERSION`, `release-key.pem` et `install.sh`, et si
`~/nodevenv/<Application root>/24` existe ; ailleurs, la page affiche les commandes. L’état et le
journal sont dans `~/asso-compta-update/`. Sans fin au bout de 30 minutes, l’essai est tenu pour
échoué. La page relit cet état toutes les 3 secondes, journal compris, tolère le redémarrage et se
recharge à la fin : rien à cliquer (sans JavaScript, un bouton « Actualiser »).

Chaque version publiée doit garder `install.sh` dans son archive : `apply.sh` l’exige.

La page Réglages annonce les nouvelles versions ; son bouton « Vérifier les mises à jour » évite
d’attendre la vérification quotidienne. Une copie du projet indique son adresse à
l’application par la même variable `RELEASES_URL`.

Les versions publiées et le script viennent du dépôt `jperidy/asso-compta`. Une copie du projet doit
publier ses propres versions avec sa propre clé, et indiquer son adresse au script par la variable
`RELEASES_URL` (`https://github.com/ORGANISATION/DEPOT/releases`).

## Installer sans version publiée

Sur un hébergement cPanel qui n’autorise pas la compilation (c’est le cas par défaut chez o2switch,
et `better-sqlite3` doit être compilée), construire **sur son poste** (Docker, processeur x86_64) :

```bash
docker compose -f docker-compose.o2switch.yml build
mkdir -p ~/asso-compta-livraison
docker run --rm asso-compta-o2switch-app \
  tar -C /home/app/application -czf - package.json app.cjs prisma.config.mjs build prisma \
  > ~/asso-compta-livraison/app.tar.gz
docker run --rm asso-compta-o2switch-app \
  tar -C /home/app/application/node_modules -czf - . \
  > ~/asso-compta-livraison/node_modules.tar.gz
scp ~/asso-compta-livraison/*.tar.gz COMPTE@SERVEUR.o2switch.net:
```

Créer l’application dans cPanel (étapes 1 à 3 du README), puis en SSH, après la commande `source …`
affichée par cPanel en haut de la fiche de l’application :

```bash
cd ~/asso-compta
ls -ld node_modules   # doit être un lien vers ~/nodevenv/…
tar -xzf ~/app.tar.gz
tar -xzf ~/node_modules.tar.gz -C "$(readlink -f node_modules)"
DATABASE_URL="mysql://UTILISATEUR:MOTDEPASSE@localhost:3306/BASE" npx prisma migrate deploy
```

Puis « Restart » dans cPanel. Ne pas lancer l’installation npm : elle tenterait de compiler. Si le
lien `node_modules` n’existe pas, s’arrêter : ce cas n’est pas couvert. Pour mettre à jour : « Stop
App », supprimer `build`, `prisma` et le contenu de `node_modules` (**jamais `data`**), recommencer
l’extraction et la migration, puis « Restart ». Cette procédure n’a pas été essayée sur un vrai
hébergement.

## Sauvegarde et restauration

La sauvegarde contient les lignes de la base (et non un fichier de base de données) : elle se
restaure dans l’application, que celle-ci utilise SQLite ou MySQL.

Réglages > Sauvegardes. Une sauvegarde est faite automatiquement à la première visite d’une personne
connectée quand la dernière a plus de 24 heures : aucune tâche planifiée à créer, et rien ne change
les jours sans visite. Un échec est signalé dans les réglages et retenté après une heure. Les
30 dernières restent sur le serveur ; avec un stockage `s3` ou `google-drive`, chacune y est aussi
envoyée. Ces archives ne contiennent que la base, les fichiers n’étant jamais modifiés ni effacés :
ils sont ajoutés au moment du téléchargement. **Télécharger régulièrement une copie hors du serveur**,
surtout en mode local, où elle est la seule autre copie des justificatifs.

La restauration redépose seulement les fichiers de l’archive absents du stockage (sur Google Drive,
retrouvés par leur nom) : rien en double. Le nombre de fichiers encore manquants est annoncé ; l’export
comptable les liste dans `justificatifs-manquants.txt` au lieu d’échouer. Pour passer d’un
environnement à un autre (local vers production), les deux doivent être à la même version : télécharger
la sauvegarde sur le premier, la restaurer sur le second.

Restaurer remplace tout le contenu et ferme les sessions ; une sauvegarde de l’état précédent est
faite juste avant. Les comptes utilisateurs du serveur sont conservés, sauf si « Garder les comptes
actuels » est décoché. Chaque donnée liée à un compte est alors rattachée à la même personne, reconnue
à son adresse e-mail ; l’auteur d’un message qui n’a pas de compte sur le serveur y reçoit un compte
désactivé, sans mot de passe ni droits. La sauvegarde doit venir d’une version ayant la même structure de base, sinon
elle est refusée. Pour reprendre une sauvegarde plus ancienne : sur une installation neuve (base
vide), installer la version de la sauvegarde (troisième argument d’`install.sh`), restaurer, puis
mettre à jour.

## Surveillance et incidents

Aucune supervision n’est fournie. À regarder :

| Quoi                       | Où                                                                                                                                                             |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Erreurs de l’application   | `~/logs/asso-compta.log` (cPanel, à régler à l’[étape 5 de l’installation](../README.md#hébergement-mutualisé-o2switch-cpanel)) ou `journalctl -u asso-compta` |
| Sauvegardes qui échouent   | Réglages > Sauvegardes (date du dernier succès et du dernier échec)                                                                                            |
| Cohérence des écritures    | Réglages > Contrôles                                                                                                                                           |
| Mise à jour en échec       | `~/asso-compta-update/asso-compta/update.log` (le second dossier porte le nom de l’« Application root »)                                                       |
| Espace disque (mode local) | les justificatifs ; les 30 sauvegardes ne contiennent que la base                                                                                              |

Les symptômes courants sont dans le [README](../README.md#en-cas-de-problème).

### Taille du fichier de log

Sur cPanel, rien ne fait tourner `~/logs/asso-compta.log` : ni l’application, ni un `logrotate`, absent
chez o2switch. Il grossit lentement, car l’application n’y écrit que ses démarrages et ses erreurs,
mais une erreur répétée peut le remplir. Pour le limiter, ajouter dans cPanel > « Tâches Cron » cette
commande, une fois par jour :

```bash
f=$HOME/logs/asso-compta.log; [ -n "$(find "$f" -size +10M)" ] && cp -p "$f" "$f.1" && : > "$f"
```

Au-delà de 10 Mo, le contenu passe dans `asso-compta.log.1`, qui remplace le précédent, et le fichier
repart de zéro sans redémarrer l’application. Les lignes écrites pendant la copie peuvent être perdues.

Après une mise à jour du code en développement avec Docker, une nouvelle migration demande
`docker compose restart app`.

## Secrets

| Secret                  | Changer                                                                                                                      |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `BACKUP_PASSPHRASE`     | ressaisir ensuite le mot de passe SMTP et ceux des adresses d’expédition ; les sauvegardes passées gardent l’ancienne phrase |
| Mot de passe de la base | modifier `DATABASE_URL`, redémarrer                                                                                          |
| Clés S3 ou Google       | créer la nouvelle, modifier les variables, redémarrer, vérifier, révoquer l’ancienne                                         |
| Clé de signature        | chaque installation doit remplacer à la main `release-key.pem`                                                               |
| Comptes                 | désactiver la personne dans Réglages > Utilisateurs ; « mot de passe oublié » pour le reste                                  |
