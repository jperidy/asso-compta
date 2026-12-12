# ADR 0001 : pile technique

Statut : accepté. Rédigé après coup, à partir de l’ancien document d’architecture.

## Contexte

Une association veut tenir factures, caisse, banque et écritures sans abonnement, sur un hébergement
mutualisé à mémoire limitée, avec des utilisateurs non comptables et souvent sur téléphone.

## Décision

SvelteKit et Svelte en une seule application Node, TypeScript strict, Prisma sur SQLite ou
MySQL/MariaDB au choix de l’installation, Tailwind sans bibliothèque de composants, PDF par
`pdfmake`, sauvegardes logiques en JSON chiffré.

## Alternatives écartées

Bibliothèque de composants (les éléments natifs suffisent et restent accessibles), navigateur sans
écran pour les PDF (mémoire), dépendance native pour les mots de passe (`scrypt` existe dans Node),
sauvegarde par les outils du serveur de base (absents ou différents d’un hébergement à l’autre).

## Conséquences

Une seule application à déployer. Deux schémas Prisma à dériver d’une même source et deux jeux de
migrations. Une sauvegarde passe d’une base à l’autre.
