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
- An operation of the imported history can still be linked to an expense or an invoice: the payment
  is then recorded at the bank date, the operation itself books nothing.
- Reconciling an unpaid invoice records its payment at the bank date. Linking an invoice already
  paid, or a movement entered by hand, books nothing and keeps the date already recorded.
- A payment may differ from its invoices by up to 0.10 € in total (rounding, card conversion). The
  difference is posted apart in the bank journal on the operation (758 when less left the bank than
  invoiced, 658 when more), so that 512 stays equal to the bank; undoing the reconciliation reverses it.
  Never accepted in bulk: only a named supplier is suggested, and the operation is opened to confirm.
- Invoices of a named supplier paid together are proposed as a group (2 to 4 invoices, same tolerance).
- The difference is booked only when the reconciliation records the payment itself: imported history
  and invoices already paid book nothing, so 512 keeps matching the opening balance.
- Reconciling an operation already booked without invoice reverses that booking first, the user
  having been told. A booking on an own bank account (51, 58) or a loan (16) is never replaced this
  way: the other half of it lives elsewhere, so it must be cancelled from the bank page.
- The first current account is 512; other accounts get 512101, 512102…
- Transfers between own accounts go through 58 on both sides.
- Only the main current account can settle invoices; partial payments are not supported.
- Saving a rule shows the operations it would change; only the ticked ones change. A booked
  operation is reversed and posted again, never edited. Matched, archived and closed-year operations
  keep their entries. By default the latest year is ticked, without probable manual choices.
- The treasury chart projection adds to the last balance the average change of the three previous years
  over the same days. It is independent of the budget forecast, which works line by line.
- The budget line of an operation comes from its nature (each account carries one). Exceptions, in
  order: a choice made by hand on the operation, then a line imposed by a rule. Automatic is the
  default for rules.
- Rules accept `*` for any text and an optional minimum amount; a rule with a reached minimum wins,
  then the longest text.
- A rule booking to 164 splits a loan instalment into capital and interest (6611) when its label
  carries `CAP` and `INT` figures adding up to the amount.
- A payment recorded within a day of a single operation of the same amount counts as obvious.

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
- A loan instalment sorted on the repayment line shows its interest on the line of account 6611,
  when the label carries both figures.
- Forecast per line: this year's actual plus the expected remainder (default), at least the budget,
  or actual only.
- Expected remainder (`expectedRemainder`): what each of the three previous years brought after the
  same date, the cut-off being averaged over ±15 days (less near the ends of the year), weighted
  5, 3, 2 from the most recent. Without the averaging, a salary paid on the 30th one year and the
  5th the next changes the forecast by a month of salary.
- The choice was made by replaying past years of one association's statements at two dates a month:
  against "previous year, exact date", the mean error on EBE fell by about 12 % and the bias nearly
  vanished. The remaining error stays large: it comes from real differences between years, so the
  forecast is an order of magnitude, not a promise. The previous year alone can still be selected.
- Imported history creates no journal entry and cannot be booked.
- The investment plan creates no entry. Its depreciation is a straight-line indication, one full
  year, per year of purchase.

## Sales from an outside tool

An imported order is what a customer owes: it books nothing. The invoices and credit notes of the
tool carry the books, each dated as issued (journal VE, 411 against the accounts of its lines). Tools
that give no invoice amounts get one invoice per order, at the order date, and a credit note where
money was given back under an invoice of its own. The OuiRésa connector takes invoices and credit
notes from the "Produits vendus détails" export, partner sales (CP-…) included. A deposit appears
there with no product, as "Vente" on account 70100000: it is booked to 4191, like any 419… account,
and is not counted as revenue. VAT entered by mistake stays in revenue. An invoice of the tool with no
product line does not appear in that export, so it is not taken over: the order it belongs to then
shows a remainder.

Each payment is booked on its own date: debit 512 (53 for cash), credit 411. A payment from or to the
customer's account in the tool is no money and books nothing: the credit already sits on their 411.
This follows OuiRésa, which books it on its client account. All other methods go to 512 or 53,
whatever the real delay; OuiRésa itself uses transit accounts (58…) for cards, cheques and holiday
vouchers, which the application does not follow. A payment with no order yet books nothing until its
order arrives. External sales are not offered to match a bank line as invoices.

What is left to collect is the order total, part of which may not be billed yet, less the payments;
once something was given back, what the invoices and credit notes leave, less the payments. Each line
keeps the day its service starts, which year-end cut-off needs (487; unused gift vouchers, 419).
Sources read: the ANC non-profit collection (règlement 2018-06) and the PCG for account 487.

Matching a payment with a bank line posts nothing: the payment already debited 512, the link only
records which line holds the money. Linking is automatic only when a single combination fits
(same method and amount are interchangeable, oldest first); otherwise the user chooses.

Year-end cut-off (Exports > Régularisations de clôture) proposes, from the line service dates and the
gift-voucher products, the share of revenue that belongs to the next year (credit 487 or 419 against
the revenue account). Each kind is one miscellaneous-operations entry (OD) on the last day of the
year, reversed the next day; cancelling it reverses both. The revenue report is before these entries.

## Inventory and indicative depreciation

The inventory posts no entry; the accountant's asset register remains the reference. Values are shown
as entered (gross, or whatever the user typed); investment grants are not deducted.

Schedule (`src/lib/domain/inventory.ts`): straight line from the date of the value, taken as the date
of entry into service; first fiscal year in proportion to the days left, start day included, over 365
and capped at one year; no residual value, no component or declining-balance method. Principle (starts
on entry into service, prorated): BOFiP BOI-BIC-AMT-20-10,
https://bofip.impots.gouv.fr/doctrine/BOI-BIC-AMT-20-10 . The day count reproduces the schedule an
accounting firm produced for one association; it is a convention, to be confirmed for another.

## To be confirmed by an accountant

None of the following has been validated by a professional.

- The mapping of each category to an account (`src/lib/server/chart/categories.ts`).
- Which purchases are assets: the user decides by picking the category; there is no amount threshold.
- 467 for expense claims.
- Cash accounting of pay: the application records no payslip, so net salaries and withholding tax
  paid are booked as salaries (6411) and contributions as 645 when they leave the bank. 421, 431 and
  4421 remain for an accountant who books the payroll.
- Investment grants received are booked to 131; releasing them to the result (139 / 747) is left to
  the accountant.
- Bank fees (627) and lease payments (612) are external costs, above EBE; only interest (66) is a
  financial cost.
- Splitting loan instalments between 164 and 6611, entered by hand from the loan schedule.
- The legal wording on quotes and invoices (VAT, late payment, recovery fee for professionals).
- Electronic invoicing obligations for an association not subject to VAT.
- Prepaid income (487), advances (419), gift vouchers sold and not used, orders not yet paid for a
  service of the next year.

## Not covered

Balance sheet, opening balances, depreciation entries, year-end entries, lettering, VAT.
