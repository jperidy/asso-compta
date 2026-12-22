# asso-compta

Accounting and invoicing for French non-profits not subject to VAT. SvelteKit 3, Svelte 5 runes,
TypeScript strict, Prisma 7 on SQLite or MySQL/MariaDB, Tailwind 4. Target: o2switch shared hosting (Passenger,
Node 24, glibc 2.28). License AGPL-3.0-or-later.

## Commands

| Need                            | Command                                                                 |
| ------------------------------- | ----------------------------------------------------------------------- |
| Dev server                      | `npm run dev` (reads `.env`, run `npm run db:deploy` first)             |
| Dev loop (seconds)              | `npm run check:quick`, `npx vitest run <files>`, `npm run test:changed` |
| Everything CI checks except E2E | `npm run verify`                                                        |
| Browser journeys + axe          | `npm run build && npm run test:e2e`                                     |
| New migration                   | see the `db-migration` skill (one per database)                         |
| Dev stack with hot reload       | `docker compose up` (app 8080, mail 8025)                               |
| Hosting-like run                | `docker compose -f docker-compose.o2switch.yml up --build`              |
| Rebuild the chart of accounts   | `python3 -I tools/build-chart.py`                                       |

The database is chosen by `DATABASE_URL`. `prisma/schema.prisma` is the source;
`npm run db:generate` derives `prisma/mysql/schema.prisma` and both clients. Tests run on SQLite,
and on MariaDB with `TEST_DATABASE_URL=mysql://root:app@127.0.0.1:3307/app` (`docker compose up -d db`).

## Layout

- `src/lib/domain/`: pure rules, no I/O, shared by server and browser
- `src/lib/server/services/`: transactions; the only place that writes business data
- `src/lib/server/{pdf,exports,storage,backup}/`
- `src/lib/components/ui/`: reusable components, use them before writing markup
- `src/routes/`: French URLs, thin: parse the form, call a service

## Rules

- Code and identifiers in English; user interface in French.
- No comments, except to explain what the code cannot say.
- Verify facts (law, accounting, library APIs) against an official source; never guess.
  Record the source in `docs/accounting.md`.
- Money is an integer number of cents. Accounting dates are `YYYY-MM-DD` strings.
- Journal entries are never updated or deleted: reverse and post again.
- Issued sales documents are immutable; cancel an invoice with a credit note.
- Forms must work without JavaScript; JavaScript only improves them.
- The working-time calendar (`/temps/[id]`) is the exception to the next rule, asked by the owner:
  values are typed in place, one save for the page.
- The inventory graph (`/inventaire/graphe`) is the other exception: dragging needs JavaScript. Without it, the
  records are moved from the existing pages (« Rattacher du matériel », « Mettre dans un ensemble »).
- A page that displays a record only displays it. Creating, editing, deleting, adding a journal line
  or a file each happen on their own page, reached by a button; never an edit form under the record.
  Saving or cancelling returns to the page the user came from, and the back link points there.
  When that page is the one just left, `components/back.ts` goes back in the history, so that the
  browser restores the scroll position; otherwise the address given in `origine` may end with a
  `#id` so that the page opens on the right row, even without JavaScript.
- In a table, a click anywhere on a row follows the link of its first cell (`components/rows.ts`, wired in
  the root layout); the link stays the way in for keyboards. Put the record's name link first.
- A form that someone has changed and leaves unsaved asks first (`components/unsaved.ts`, wired in `ui/Form.svelte`):
  use `Form` for every form that saves, never a bare `<form method="POST">` around fields.
- Think the journey through before the screen: one page, one purpose; no two fields that sound alike;
  no raw long list (chart accounts…) without the usual choices first and a search.
- Tailwind classes only, no hand-written CSS; shared ones live in `components/ui/styles.ts`.
- The application is private: keep it out of search engines.
- Every page works on a phone, with nothing removed there: follow the `responsive` skill.
- Accessibility target RGAA 4.1.2 (see `docs/accessibility.md`).
- Lightweight dependencies only; no headless browser at runtime.
- The repository is public material: no data from any real association, even in tests.

## SvelteKit 3 differences

Config lives in `vite.config.ts` (no `svelte.config.js`), `$lib` is replaced by `#lib`,
`$app/environment` by `$app/env`, hook types come from `@sveltejs/kit/hooks`.

## Definition of done

1. `npm run verify` and the E2E tests pass.
2. Review with `/review-change` (code, security, accounting, accessibility).
3. Interface changes checked on phone, narrow window and desktop with the `responsive` skill.
4. Documentation updated in the same change (`docs-update` skill): the in-app manual and every
   project document the change touches.
5. `package.json` is already at the version the next tag will carry. A tag cannot be moved or reused, and
   the release workflow refuses a tag that differs from `package.json`. So the first change made after
   a tag raises the version (`npm version X.Y.Z --no-git-tag-version`, which also updates the lock file),
   once and not per commit; later changes before that tag leave it alone. Never tag or push without the
   owner's approval.
6. Before any push, read the result of the latest CI run on the branch (GitHub Actions, `gh run list` /
   `gh run view --log-failed`, or the log the owner pastes). A red run is investigated and fixed first,
   and a failure that only shows on CI (timing, slower runner) is not dismissed because it passes locally.
   After the push, watch the new run until it is green before tagging.
