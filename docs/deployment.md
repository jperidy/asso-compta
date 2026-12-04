# Déploiement et exploitation

**Aucun déploiement n’a été fait.** Les étapes ci-dessous restent à valider sur le serveur.

## En local, dans un environnement proche d’o2switch

```bash
docker compose -f docker-compose.o2switch.yml up --build   # http://localhost:8080
```

AlmaLinux 8, Node 24.22.3, Apache et Passenger, mémoire limitée à 1 Go. Les limites CloudLinux
réelles ne sont pas reproduites.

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

## À faire avant la mise en service

1. Construire sur une machine compatible (glibc 2.28) et transférer le résultat.
2. Déclarer l’application Node dans cPanel, fichier de démarrage `app.cjs`.
3. `npx prisma migrate deploy`, puis première installation aussitôt : tant qu’aucun compte
   n’existe, la page d’installation est ouverte à tous.
4. Planifier la sauvegarde quotidienne : **pas encore automatisée**.

## Sauvegarde et restauration

Réglages > Sauvegardes. Les 30 dernières restent sur le serveur ; en mode Google Drive, chacune y
est aussi envoyée. En mode local, l’archive contient les justificatifs, et il faut en télécharger
une copie. Après la restauration d’une sauvegarde d’une version plus ancienne, redémarrer
l’application après `npx prisma migrate deploy`.
