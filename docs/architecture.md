# Architecture

One SvelteKit process renders the interface and runs the business logic. One installation serves
one association. SQLite holds the data; attachments go to local disk or Google Drive.

| Decision                            | Reason                                                                                  |
| ----------------------------------- | --------------------------------------------------------------------------------------- |
| SvelteKit with `adapter-node`       | one process, little client JavaScript, forms work without it                            |
| Prisma 7.10.1 with `better-sqlite3` | migrations; native module verified on AlmaLinux 8. Do not upgrade to the 8 pre-releases |
| No component library                | native elements are enough and stay accessible                                          |
| `pdfmake`                           | PDF without a headless browser                                                          |
| Passenger with a single instance    | a restore replaces the database file, which a second process would not see              |
| `scrypt` from Node                  | no native password dependency                                                           |

Known limit: five failed sign-ins lock an account for 15 minutes, so someone who knows an address
can lock it on purpose.

Known limit: `npm audit` reports a high severity issue in `effect`, pulled in by the Prisma
command line tool (used for migrations only). Re-check at each upgrade.

## External services called by the browser

Address suggestions use the Géoplateforme geocoder
(https://data.geopf.fr/geocodage, https://www.data.gouv.fr/dataservices/api-geoplateforme-geocodage):
no key, 50 requests per second per IP, Licence Ouverte 2.0. What the user types in an address field
is sent to it. The fields stay usable by hand when it is unreachable.
