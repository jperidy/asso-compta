# Contribuer

## Préparer son poste

Voir [README](README.md#installation-locale). Node.js 24 obligatoire (`nvm use`) : avec une version
plus ancienne, `better-sqlite3` échoue sans message clair.

## Branches et commits

`main` est la branche publiée ; travailler sur une branche et ouvrir une pull request, que la CI doit
passer. Un commit dit en une phrase en anglais ce que la personne utilisatrice y gagne ou ce qui était
cassé.

## Boucle de travail

```bash
npm run check:quick            # types, en quelques secondes
npx vitest run tests/…         # les tests concernés
npm run test:changed
```

En fin de lot :

```bash
npm run verify                 # lint, types, tests avec couverture, construction
npm run test:e2e               # parcours navigateur et accessibilité (après la construction)
```

Deux séries de parcours ne peuvent pas tourner en même temps. Après une migration, essayer aussi sur
MariaDB (voir [README](README.md#tests)).

## Avant d’ouvrir une pull request

- chaque fonctionnalité a ses tests : unitaire (règle), intégration (service), parcours (écran) ;
- une page qui affiche n’a pas de formulaire ; les formulaires marchent sans JavaScript ;
- vérifié à 375 px de large : rien ne déborde, les boutons ne se touchent pas ;
- un fait juridique, comptable ou d’API est vérifié à la source et noté dans
  [docs/accounting.md](docs/accounting.md) ;
- aucune donnée d’une association réelle, même dans les tests : le dépôt est public ;
- la documentation est à jour dans le même changement : le manuel de l’application
  ([manual.ts](src/lib/domain/manual.ts), [help.ts](src/lib/domain/help.ts)), [DAT](docs/DAT.md),
  [DEX](docs/DEX.md), [parcours](docs/journeys.md), [dette](docs/DETTE-TECHNIQUE.md) ; la liste
  complète est dans la procédure [docs-update](.claude/skills/docs-update/SKILL.md) ;
- `package.json` porte la version du prochain tag (le premier changement après un tag la monte, avec
  `npm version X.Y.Z --no-git-tag-version`).

## Revue

Code, sécurité, comptabilité, accessibilité (commande `/review-change` avec l’agent Claude).

## Travailler avec l’agent Claude

Les consignes sont dans [CLAUDE.md](CLAUDE.md), les procédures dans `.claude/` (migration, nouvelle
fonctionnalité, composant, documentation, publication). Pousser, taguer et déployer demandent l’accord du
propriétaire.
