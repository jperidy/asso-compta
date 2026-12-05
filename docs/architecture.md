# Architecture

One SvelteKit process renders the interface and runs the business logic. One installation serves
one association. SQLite or MySQL/MariaDB holds the data; attachments go to local disk or Google Drive.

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

Known limit: `npm audit` reports a high severity issue in `effect`, pulled in by the Prisma
command line tool (used for migrations only). Re-check at each upgrade.

## External services called by the browser

Address suggestions use the Géoplateforme geocoder
(https://data.geopf.fr/geocodage, https://www.data.gouv.fr/dataservices/api-geoplateforme-geocodage):
no key, 50 requests per second per IP, Licence Ouverte 2.0. What the user types in an address field
is sent to it. The fields stay usable by hand when it is unreachable.
