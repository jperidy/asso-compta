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

## Sauvegarde et restauration

La sauvegarde contient les lignes de la base (et non un fichier de base de données) : elle se
restaure dans l’application, que celle-ci utilise SQLite ou MySQL.

Réglages > Sauvegardes. Les 30 dernières restent sur le serveur ; en mode Google Drive, chacune y
est aussi envoyée. En mode local, l’archive contient les justificatifs, et il faut en télécharger
une copie. Après la restauration d’une sauvegarde d’une version plus ancienne, redémarrer
l’application après `npx prisma migrate deploy`.
