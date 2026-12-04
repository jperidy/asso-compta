# Accounting rules and sources

## Sources

| Subject             | Source                                                                                                                                                    |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chart of accounts   | ANC 2014-03 (version of 1 January 2026), https://www.anc.gouv.fr/files/anc/files/1_Normes_fran%C3%A7aises/recueil/2026/PCG--1er-janvier-2026.pdf          |
| Non-profit accounts | ANC 2018-06, art. 320-1 and 320-2, https://www.anc.gouv.fr/files/anc/files/1_Normes_fran%C3%A7aises/Plans%20comptables/2026/Recueil-non-lucratif-2026.pdf |
| FEC format          | art. A47 A-1 of the Livre des procédures fiscales, https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000027804775                                   |

`src/lib/server/chart/accounts.json` is generated from the two PDFs by `tools/build-chart.py`.

## Entries

| Event                  | Journal  | Debit           | Credit                     |
| ---------------------- | -------- | --------------- | -------------------------- |
| Supplier invoice       | AC       | expense account | 401 (404 for fixed assets) |
| Expense claim          | AC       | expense account | 467                        |
| Payment                | BQ or CA | 401, 404 or 467 | 512 or 53                  |
| Sales invoice          | VE       | 411             | income account             |
| Credit note            | VE       | income account  | 411                        |
| Receipt                | BQ or CA | 512 or 53       | 411                        |
| Income without invoice | BQ or CA | 512 or 53       | income account             |
| Cash deposit           | BQ       | 512             | 53                         |

Entries are numbered continuously per fiscal year and corrected by reversal. If a year is closed,
the reversal is dated today.

## To be confirmed by an accountant

None of the following has been validated by a professional.

- The mapping of each category to an account (`src/lib/server/chart/categories.ts`).
- Which purchases are assets: the user decides by picking the category; there is no amount threshold.
- 467 for expense claims.
- The legal wording on quotes and invoices (VAT, late payment, recovery fee for professionals).
- Electronic invoicing obligations for an association not subject to VAT.

## Not covered

Balance sheet, opening balances, depreciation, year-end entries, lettering, VAT.
