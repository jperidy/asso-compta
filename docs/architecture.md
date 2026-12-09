# Architecture

One SvelteKit process renders the interface and runs the business logic. One installation serves
one association. SQLite or MySQL/MariaDB holds the data; attachments go to local disk, S3 or Google Drive.

| Decision                                 | Reason                                                                                                |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| SvelteKit with `adapter-node`            | one process, little client JavaScript, forms work without it                                          |
| Prisma 7.10.1, SQLite or MariaDB adapter | chosen by `DATABASE_URL`; two generated clients from one schema. Do not upgrade to the 8 pre-releases |
| `utf8mb4_bin` on MySQL                   | names compare the same way as in SQLite                                                               |
| Serializable transactions on MySQL       | numbering and balances stay right under concurrency; SQLite writes one at a time                      |
| Logical backup (JSON rows)               | no server tool needed, and a backup moves from SQLite to MySQL or back                                |
| No component library                     | native elements are enough and stay accessible                                                        |
| `pdfmake`                                | PDF without a headless browser                                                                        |
| Passenger with a single instance         | memory is limited, and some caches are per process                                                    |
| `scrypt` from Node                       | no native password dependency                                                                         |

Known limit: five failed sign-ins lock an account for 15 minutes, so someone who knows an address
can lock it on purpose.

A sign-in attempt takes as long whether or not the address has an account (a dummy hash is checked
otherwise), so response times do not reveal which addresses exist. Links sent by e-mail are built from
`ORIGIN`: without it, the adapter trusts the `Host` header and a forged one would poison them, so
`ORIGIN` is mandatory on a server. HTTPS responses carry `Strict-Transport-Security`.

Known limit: `npm audit` reports a high severity issue in `effect`, pulled in by the Prisma
command line tool (used for migrations only). Re-check at each upgrade.

## External services called by the browser

Address suggestions use the Géoplateforme geocoder
(https://data.geopf.fr/geocodage, https://www.data.gouv.fr/dataservices/api-geoplateforme-geocodage):
no key, 50 requests per second per IP, Licence Ouverte 2.0. What the user types in an address field
is sent to it. The fields stay usable by hand when it is unreachable.

## Inventory

`Equipment` is the physical record, `AssetLine` a value in the fixed assets; `AssetShare` links them
many to many, the amount being split equally. A value or a journal line points to its invoice through
`purchaseId`, or through `transactionId` (a bank debit) for the years with no recorded purchase. Documents reuse `Attachment`, `isPhoto` marking the one
picture of a record. Removing one from a record
removes the link only: storage has no delete. Equipment documents are not part of the accountant archive.

## Access

Three roles: administrator (everything, including the settings), editor (records and prepares
documents) and viewer (read only). Cost estimates of quotes (`canEstimateCosts`) are open to the
first two: the hourly staff costs they rest on reach the browser of an editor, though the page that
lists them in the settings stays administrator-only. Changing one's e-mail address asks for the
current password, as the address receives the reset links.

On top of the role, an administrator can restrict a user per area (`src/lib/domain/permissions.ts`:
expenses, customer invoices, other revenue, bank, cash, budget, accounting, contacts, agreements,
inventory): no access, read only, or read and entry. The role is the ceiling, so a viewer never gets
entry. Only the exceptions are stored (`User.permissions`, e.g. `banque:read,caisse:none`). The hook
(`src/hooks.server.ts`) refuses a path whose area is `none`, and a write when the level is `read`;
the menu and the dashboard hide what the user cannot open. Paths outside the areas (dashboard, help,
profile) stay open to every signed-in user, and settings stay administrator-only. The dashboard
totals are not filtered by area.

## Data check

`src/lib/domain/integrity.ts` runs read-only checks on the books: unbalanced or out-of-year entries,
reversals that are not the exact opposite of the entry they cancel, supplier and client balances that
disagree with the paid state of a purchase or invoice, sale totals that differ from their lines, entries
whose source no longer exists, accounts missing from the chart, gaps in entry and document numbering,
bank matches on unpaid documents. Administrators see the result in Réglages, Contrôles, and a card on the
dashboard when an error exists.

The report sent to the maintainer holds only check codes, counts and technical numbers (never a name, a
label or an amount) plus the application version, database kind and Node version. It is sent only when an
administrator clicks the button after reading the preview, to the address in `MAINTAINER_EMAIL`, through
the association's own mail settings. Without those two, the report can be downloaded and passed on by hand.
