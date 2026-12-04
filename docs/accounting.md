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
| Bank line, money out   | BQ       | chosen account  | bank account               |
| Bank line, money in    | BQ       | bank account    | chosen account             |

Entries are numbered continuously per fiscal year and corrected by reversal. If a year is closed,
the reversal is dated today.

## Bank statements

- Importing books nothing.
- Reconciling an unpaid invoice records its payment at the bank date. Linking an invoice already
  paid, or a movement entered by hand, books nothing and keeps the date already recorded.
- The first current account is 512; other accounts get 512101, 512102…
- Transfers between own accounts go through 58 on both sides.
- Only the main current account can settle invoices; partial payments are not supported.

## Budget and history

- The budget page is a management income statement built from bank operations (cash basis): no
  accrual, so it differs from the accountant's accounts.
- Each budget line has a role placing it in the cascade (`src/lib/domain/statement.ts`): gross margin,
  added value, EBE, operating, current and net result, then self-financing capacity (CAF) and
  treasury change.
- Depreciation and released investment grants are never in the bank: budget and actual amounts are
  typed per year, spread by elapsed months for the "to date" columns, and left out of CAF and treasury.
- A year without a typed actual uses its budget.
- Amounts are signed: positive when money comes in.
- Forecast per line: actual plus what remained of the previous year (default), at least the budget,
  or actual only.
- Imported history creates no journal entry and cannot be booked.
- The investment plan creates no entry. Its depreciation is a straight-line indication, one full
  year, per year of purchase.

## To be confirmed by an accountant

None of the following has been validated by a professional.

- The mapping of each category to an account (`src/lib/server/chart/categories.ts`).
- Which purchases are assets: the user decides by picking the category; there is no amount threshold.
- 467 for expense claims.
- Booking salaries (421) and social contributions (431) from bank lines: the application records no
  payslip, so these accounts are only debited. Using the 641 and 645 categories instead records the
  expense when it is paid.
- Splitting loan instalments between 164 and 6611, entered by hand from the loan schedule.
- The legal wording on quotes and invoices (VAT, late payment, recovery fee for professionals).
- Electronic invoicing obligations for an association not subject to VAT.

## Not covered

Balance sheet, opening balances, depreciation, year-end entries, lettering, VAT.
