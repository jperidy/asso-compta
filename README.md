# asso-compta

Gestion des factures, devis et écritures pour les associations non soumises à la TVA.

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

## Développer (avec rechargement à chaud)

```bash
docker compose up
```

| Service                                    | Adresse               |
| ------------------------------------------ | --------------------- |
| Application                                | http://localhost:8080 |
| E-mails envoyés (simulés, Mailpit)         | http://localhost:8025 |
| Console S3 (AIStor, profil `s3` seulement) | http://localhost:9001 |

Dans l’application, Réglages, E-mail : serveur `mail`, port `1025`, sans identifiant.

Stockage S3 (facultatif) : placer la licence AIStor dans `minio.license` (ignoré par git), puis
ajouter à `.env` :

```
STORAGE_DRIVER=s3
COMPOSE_PROFILES=s3
```

Repartir d’une base vide : `docker compose down -v`.

## Essayer dans un environnement proche d’o2switch

```bash
docker compose -f docker-compose.o2switch.yml up --build
```

Sans Docker : `cp .env.example .env && npm ci && npm run db:deploy && npm run dev`.

Documentation : [architecture](docs/architecture.md), [comptabilité](docs/accounting.md),
[accessibilité](docs/accessibility.md), [parcours](docs/journeys.md),
[déploiement](docs/deployment.md).

Licence [AGPL-3.0-or-later](LICENSE).
