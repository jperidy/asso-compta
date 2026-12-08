# Déploiement et exploitation

**Aucun déploiement n’a été fait.** Les étapes ci-dessous restent à valider sur le serveur.

## Variables

Voir `.env.example`. `BACKUP_PASSPHRASE` : 16 caractères au moins, à conserver dans le gestionnaire
de mots de passe, sinon les sauvegardes sont illisibles. `ORIGIN` : adresse publique exacte.
`BODY_SIZE_LIMIT` : obligatoire (la valeur par défaut, 512 Ko, refuse la plupart des fichiers) ; il
doit aussi couvrir la taille des sauvegardes à restaurer.

## Google Drive

`STORAGE_DRIVER=google-drive` avec `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
`GOOGLE_REFRESH_TOKEN` (droit `drive.file`) et `GOOGLE_DRIVE_FOLDER_ID`. Avec le droit
`drive.file`, le dossier doit avoir été créé par la même application. **Le connecteur n’a été testé
qu’avec un faux serveur.** Changer de mode de stockage ne migre pas les fichiers existants.

## E-mail et liens

`ORIGIN` doit être l’adresse publique exacte : elle sert à construire les liens d’invitation et de
réinitialisation. Le serveur SMTP se configure dans l’application ; son mot de passe est chiffré
avec `BACKUP_PASSPHRASE`, à ne donc pas changer sans le ressaisir.

## Mise en service

Les procédures d’installation (serveur Linux, o2switch) sont dans le
[README](../README.md#installation-sur-un-serveur). La sauvegarde quotidienne n’est **pas encore
automatisée**.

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

Pousser le tag déclenche `release.yml`, qui teste, construit sur AlmaLinux 8, signe et publie. Le tag
doit correspondre à la version de `package.json`. Le dépôt doit être public pour que les
installations puissent télécharger sans jeton.

Si la publication échoue, corriger, puis publier sous le numéro suivant : un tag poussé ne se déplace
pas.

## Installer ou mettre à jour avec `install.sh` (o2switch)

**Pas encore essayé sur un vrai hébergement.** Prérequis : l'application créée dans cPanel (voir le
README, étapes 2 et 3) avec ses variables. En SSH :

```bash
curl -fsSLO https://github.com/jperidy/asso-compta/releases/latest/download/install.sh
bash install.sh asso-compta https://compta.exemple.org
```

Le script lit `DATABASE_URL` dans les variables cPanel de l'application (commande
`cloudlinux-selector`). Sur un hébergement sans cette commande, la mettre dans un fichier `.env`
(`chmod 600`) du dossier de l'application.

La même commande met à jour. Le script vérifie la signature, sauvegarde la base et `data/` dans
`~/asso-compta-backups/` (5 dernières), remplace le code, migre, redémarre et vérifie la page. En
cas d'échec il remet le code précédent, mais pas la base.

## Sauvegarde et restauration

La sauvegarde contient les lignes de la base (et non un fichier de base de données) : elle se
restaure dans l’application, que celle-ci utilise SQLite ou MySQL.

Réglages > Sauvegardes. Les 30 dernières restent sur le serveur ; en mode Google Drive, chacune y
est aussi envoyée. En mode local, l’archive contient les justificatifs, et il faut en télécharger
une copie. Après la restauration d’une sauvegarde d’une version plus ancienne, redémarrer
l’application après `npx prisma migrate deploy`.
