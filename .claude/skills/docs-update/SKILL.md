---
name: docs-update
description: Use before finishing any change, merge request or release of asso-compta, to update the in-app user manual and the project documents
---

Go through the diff, then through this list. A merge request is not ready while one line that applies
is missing.

## For the people who use the application (French, plain words)

| File                       | Update when                                                    |
| -------------------------- | -------------------------------------------------------------- |
| `src/lib/domain/manual.ts` | a user can see or do something differently: page, button, rule |
| `src/lib/domain/help.ts`   | a frequent question changes, or a new one is likely            |

- Quote buttons and menus exactly as on screen: copy them from the `.svelte` file, never from memory.
  Renaming a label means searching both files for the old one.
- Say what to do, in order; no field names of the database, no accounting word absent from the
  chapter « Les mots de la comptabilité ».
- A section linking to a page where one adds or imports sets `write: true`, so that read-only
  profiles are not sent there.

## For the people who develop and host it

| File                      | Update when                                                       |
| ------------------------- | ----------------------------------------------------------------- |
| `docs/journeys.md`        | a journey is added or changes                                     |
| `docs/accounting.md`      | an accounting or legal rule, with its official source             |
| `docs/DAT.md`             | data model, architecture, security, external call                 |
| `docs/DEX.md`             | variable, installation, release, backup, operation, incident      |
| `docs/DETTE-TECHNIQUE.md` | a known gap appears or is closed                                  |
| `docs/accessibility.md`   | a new kind of component or a known accessibility gap              |
| `docs/adr/`               | a choice that would be costly to undo (new file, never rewritten) |
| `README.md`               | the list of features, the installation steps, a common problem    |
| `.env.example`            | a new variable                                                    |

In the merge request description, name the documents updated; if none, say why.
