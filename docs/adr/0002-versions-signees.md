# ADR 0002 : installation par versions construites et signées

Statut : accepté. Rédigé après coup.

## Contexte

L’hébergeur visé (o2switch) interdit la compilation, or `better-sqlite3` doit être compilée ; sa
glibc est ancienne (2.28). Les associations n’ont pas de compétence technique sur place.

## Décision

GitHub Actions construit sur AlmaLinux 8, dépendances comprises, et signe l’archive (Ed25519).
`install.sh` vérifie la signature, sauvegarde, remplace le code, migre et revient en arrière si
l’application ne répond pas. La même mise à jour se lance depuis les réglages.

## Alternatives écartées

Construire sur le serveur (impossible), image de conteneur (pas sur un mutualisé), envoi à la main de
fichiers (gardé comme secours, voir [DEX.md](../DEX.md#installer-sans-version-publiée)).

## Conséquences

La clé privée est critique. Un tag ne se déplace pas : `package.json` porte toujours la version du
prochain tag.
