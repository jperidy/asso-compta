# Accounting rules and sources

## Sources

| Subject             | Source                                                                                                                                                    |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chart of accounts   | ANC 2014-03 (version of 1 January 2026), https://www.anc.gouv.fr/files/anc/files/1_Normes_fran%C3%A7aises/recueil/2026/PCG--1er-janvier-2026.pdf          |
| Non-profit accounts | ANC 2018-06, art. 320-1 and 320-2, https://www.anc.gouv.fr/files/anc/files/1_Normes_fran%C3%A7aises/Plans%20comptables/2026/Recueil-non-lucratif-2026.pdf |
| FEC format          | art. A47 A-1 of the Livre des procédures fiscales, https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000027804775                                   |

`src/lib/server/chart/accounts.json` is generated from the two PDFs by `tools/build-chart.py`.

## Entries

| Event                  | Journal  | Debit                 | Credit                     |
| ---------------------- | -------- | --------------------- | -------------------------- |
| Supplier invoice       | AC       | expense account       | 401 (404 for fixed assets) |
| Expense claim          | AC       | expense account       | 467                        |
| Payment                | BQ or CA | 401, 404 or 467       | 512 or 53                  |
| Sales invoice          | VE       | 411                   | income account             |
| Credit note            | VE       | income account        | 411                        |
| Receipt                | BQ or CA | 512, 5112, 5118 or 53 | 411                        |
| Cheques or vouchers in | BQ       | 512                   | 5112 or 5118               |
| Income without invoice | BQ or CA | 512 or 53             | income account             |
| Cash deposit           | BQ       | 512                   | 53                         |
| Bank line, money out   | BQ       | chosen account        | bank account               |
| Bank line, money in    | BQ       | bank account          | chosen account             |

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

## Budget: where the accounting year should end

- The « Budget » page is built from the books (accrual basis), so it agrees with the accounts:
  `landingReport`. « Trésorerie » and « Détail et saisie » are built from bank operations.
- Accounts are placed by class (6 expenses, 7 products; 70 sales, 74 subsidies, 747 and 777
  released investment grants: see the chart of ANC 2018-06 above). Sales are grouped by activity,
  the rest by the budget line of the account.
- Past years kept outside the application are taken over from the FEC (art. A47 A-1 above), or from
  yearly totals per account. They create no entry. The entry that closes a year (it moves classes 6
  and 7 into account 120 or 129) is left out.
- Expected remainder: what the three previous years with dated entries booked after the same date,
  weighted 5, 3, 2, year-end entries included. Accounting dates being steady, no smoothing. It
  also replays one-off year-end entries (a deferred refund, for instance): it is an estimate. The
  user can replace it line by line for the year in progress (`LandingAdjustment`); what is booked
  afterwards is taken off the typed figure.
- Without a dated past year, the remainder is what misses to reach the budget. Depreciation and
  released grants take the amount typed in the budget, unless it is zero.

## Budget and history

- The bank side of the budget is a management income statement on a cash basis: no accrual.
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
- The yearly treasury curves reach back to the first operation known. Before every account was
  followed, the total is the balance on a 31 December minus what came from or went outside since:
  lines sorted under an account 58 (internal transfers, chart of ANC 2014-03) are left aside.
  Interest received by the accounts not yet followed is missing.
- The curves are monotone cubic interpolations (Fritsch and Carlson, SIAM J. Numer. Anal. 17, 1980):
  a rounded line never goes beyond the balances it joins.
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

Each payment is booked on its own date: debit 512 (53 for cash, 5112 for a cheque, 5118 for a holiday voucher), credit 411. A payment from or to the
customer's account in the tool is no money and books nothing: the credit already sits on their 411.
This follows OuiRésa, which books it on its client account. Cards and transfers go to 512, whatever the real delay; OuiRésa itself uses transit accounts (58…) for
cards, which the application does not follow. Cheques wait on 5112 and holiday vouchers on 5118 until
their bank line is linked. A payment with no order yet books nothing until its
order arrives. External sales are not offered to match a bank line as invoices.

What is left to collect is the order total, part of which may not be billed yet, less the payments;
once something was given back, what the invoices and credit notes leave, less the payments. Each line
keeps the day its service starts, which year-end cut-off needs (487; unused gift vouchers, 419).
Sources read: the ANC non-profit collection (règlement 2018-06) and the PCG for account 487.

Matching a card or transfer payment with a bank line posts nothing: the payment already debited 512, the
link only records which line holds the money. For cheques and holiday vouchers the link posts one BQ
entry per account, 512 against 5112 or 5118 (and the ANCV commission, below). Linking is automatic only when a single combination fits
(same method and amount are interchangeable, oldest first); otherwise the user chooses.

Year-end cut-off (Exports > Régularisations de clôture) proposes, from the line service dates and the
gift-voucher products, the share of revenue that belongs to the next year (credit 487 or 419 against
the revenue account). Each kind is one miscellaneous-operations entry (OD) on the last day of the
year, reversed the next day; cancelling it reverses both. The revenue report is before these entries.

## Payments in several times

An expense or an invoice made here can be paid in several payments (cash then card, a cheque
and a card, a deposit and the balance). Each payment (`InvoicePayment`) has its own date, method and
amount, and posts its own entry on 512 or 53 against the supplier or the customer; cancelling one
reverses that entry only. The document is paid once the payments cover it: `paymentDate` and
`paymentMethod` on the document then follow the last payment, and `status` becomes PAID for an
invoice. Amounts are in the sign of the document. Payments of orders taken in an outside tool stay
in `SalesPayment`.

A bank link (`BankMatch`) covers an amount of the document and may be one of several. What a bank line
can still take is the total, less cash payments (cash never reaches the bank), less what links already
cover; the document stays on offer until that is zero. Linking an amount already paid by another
means only links; the rest is paid on the date of the line, and undoing the link cancels that payment.
A line smaller than the one document chosen is a partial payment only when asked for: the difference is
not a gap to book. Gaps of a few cents are still booked on 658 or 758.

Imported card and cheque payments were booked on 512 (or 5112) when imported, at the amount the sales
tool gives. A remittance that misses its payments by at most 1 € ("À un écart près") is linked only on
request, with the reason, and the difference is booked like a settlement gap (bank journal, 758 when
the bank received more, 658 when less), so that 512 stays equal to the statement; undoing the link
reverses it. On imported history (archived lines) nothing is booked, as for any reconciliation there: the gap
is already in the books the history came from. When the sales tool holds a wrong amount, correcting it there is preferred: the
remittance then matches without a gap. Card remittances are credited gross and the commission is debited
apart under the same reference (`COM CB …`), booked on 627; a gap is therefore not the commission. When the
statements carry commission lines but none for the remittance, a shortfall of 0.2 % to 0.6 % is refused as a
settlement gap: it is a bank charge (627). Source: tarif professionnel Banque Populaire Grand Ouest 2026
(card remittance value date J, working days Monday to Friday) and ANC, Plan de comptes PCG 2025 (627, 658,
758); details in docs/controle-encaissements.md.

## Cash book

The cash account is 53 (journal CA). Its balance is the sum of its journal lines, so it always equals
what came in less what went out: invoices paid in cash (debit 53, credit 411), expenses paid in cash
(debit 401 or 467, credit 53), income without invoice, deposits to and withdrawals from the bank
(512 against 53, which a bank line can be matched to like any manual movement).

Cash whose reason is not known yet waits on 471, "compte d'attente" (debit 53 credit 471 when
received, debit 471 credit 53 when paid out). Tying it to an invoice or an expense cancels that
entry and records an ordinary cash payment of the same amount on the date of the movement.

A count (`CashCount`) takes the amount really in hand. The books are never edited: the difference
with the balance of that day is posted, a shortfall on 658 (debit) and a surplus on 758 (credit), the
same accounts as the few cents of settlement gaps. The explanation is kept with the count; a gap with
no explanation is listed as "à justifier" on the dashboard. Cancelling a count reverses its entry.
Sources: the PCG (ANC, règlement 2014-03, consolidated at 1 January 2026) gives 658 and 758 as the
miscellaneous operating charges and products; practice books cash differences there
(https://www.swapn.fr/blog/caisse-comptabilite). To be confirmed by the accountant, in particular for
a count that shows a large or repeated gap.

Identified history lines (`BankTransaction.cashTransfer`, imported before the books started) post nothing. When they fall in an open fiscal year the user may book them as a transfer between the cash 53 and the bank account of the line (journal CA, source BANK): the opening balances are those of the start of the year, so a movement of the year must reach both accounts. Years without a fiscal year or closed ones are never booked.

## Agreements

Agreements (subsidies, partnerships, premises lent, sponsorship) post nothing. A bank line can be
tied to one agreement (`BankTransaction.agreementId`), of the same sign as the money of the
agreement; the line keeps its booking and its budget line. What is received is the sum of those
lines, compared with the planned amount and the schedule. The records are not accounting documents:
the accountant's own file stays the reference for the commitment (engagement hors bilan, fonds
dédiés) of a subsidy, which the application does not compute. An agreement may name a budget
funder (`Agreement.funderId`); attaching the recognised transfers only sets `agreementId` on free
bank lines whose label the funder's words match, inside the agreement period (-30 / +60 days).

## Inventory and indicative depreciation

The inventory posts no entry; the accountant's asset register remains the reference. Values are shown
as entered (gross, or whatever the user typed); investment grants are not deducted.

Schedule (`src/lib/domain/inventory.ts`): straight line from the date of the value, taken as the date
of entry into service; first fiscal year in proportion to the days left, start day included, over 365
and capped at one year; no residual value, no component or declining-balance method. Principle (starts
on entry into service, prorated): BOFiP BOI-BIC-AMT-20-10,
https://bofip.impots.gouv.fr/doctrine/BOI-BIC-AMT-20-10 . The day count reproduces the schedule an
accounting firm produced for one association; it is a convention, to be confirmed for another.

## Counter sales: invoices and cash register software

Read or searched on 2026-12-12.

- Goods sold to a private person (drinks, ice cream): no invoice or note is required unless the
  customer asks, apart from particular cases such as distance selling
  (https://entreprendre.service-public.gouv.fr/vosdroits/F23208). Services to a private person: a note
  is required from 25 € including tax, on request below (arrêté n° 83-50/A,
  https://www.legifrance.gouv.fr/loda/id/JORFTEXT000000494187/ ; seen through a search summary, the text
  itself not read). A sale to a professional calls for an invoice (Code de commerce L441-9, not read
  here).
- Recording the sales of a day in one line is tolerated under 76 € per operation when supporting
  records are kept (BOI-TVA-DECLA-30-10-10 §220-250, https://bofip.impots.gouv.fr/bofip/1027-PGP).
  This is a VAT framework; no rule of its own was looked up for an association.
- Certified cash register software (CGI art. 286 I 3° bis) concerns persons liable to VAT; franchise
  en base and exclusively exempt persons are outside it (BOI-TVA-DECLA-30-10-30 §10 and §25, version of
  25/03/2026, https://bofip.impots.gouv.fr/bofip/10691-PGP.html).

The application keeps one numbered ticket per sale (series T), which goes beyond these requirements.
To be confirmed by the accountant.

## Sources to verify for the target journeys

Found through secondary sources only, to read in the official text before any development
(see `docs/parcours-cibles.md`):

- Closing entries (accruals, prepaid and deferred items, extourne on the first day of the next year): general
  principles, accounts 486 and 487 for prepaid expenses and deferred income.
- Irreversibility of validated entries and entries dated in a closed period: PCG art. 921-3 and
  BOI-CF-IOR-60-40-20 (https://bofip.impots.gouv.fr/doctrine/BOI-CF-IOR-60-40-20), which say an entry for a
  closed period is recorded on the first day of the open period, with its original date mentioned.
- Subsidies recognised at the notification (account 441 / 74): to confirm in ANC 2018-06.

## Closing, opening and year-end entries

All the accounts below come from the chart of accounts of the application and have to be confirmed by the accountant (see "To be confirmed by an accountant").

- **Closing a fiscal year** is final. One entry in the OD journal, dated the first day of the next year (source `CARRYFORWARD`), carries every balance sheet account (classes 1 to 5) forward; the result of the year (the net of classes 6 and 7) goes to 120 (surplus) or 129 (deficit). Its allocation to 110 or 119 is decided by the general assembly and entered afterwards. The checklist blocks the closing while 120 or 129 still carry the previous year's result (otherwise the carry-forward would mix two results on 120), or while 471 is not cleared (PCG art. 1214-47: its entries are reclassified at year end); it asks for a look at a cash account (each 53 on its own) that went below zero on any day, at 58 (a transfer sent before 31 December may land after it, PCG art. 1215-58), at 5112 and 5118 (cheques and holiday vouchers still waiting on 31 December), at expense accounts with a credit balance and income accounts with a debit balance (603, 609, 619, 629, 709 and 713 excepted), at inventory values without an asset account (not depreciated), and at grant accounts (13) when no grant is recorded. Source for the cash: a till cannot hold less than nothing, so a credit balance shows receipts missing or a deposit booked too early; a cash count supports the inventory of PCG art. 1021-3 (« Toute entité contrôle au moins une fois tous les douze mois les données d'inventaire »). It is a check, not a lock, since a later entry cannot undo a past day. Source for the opening: PCG art. 112-2, the opening balance sheet of a year is the closing balance sheet, before allocation, of the previous one.
- **Corrections after a closing** never reopen the year: a reversal lands on the first day of the open year and its label recalls the date of the original entry.
- **Opening balances** (settings): one OD entry; what is missing to balance it goes to 110 (credit) or 119 (debit), and the message after saving says how much, since an imported balance that does not balance usually misses a line. Enter the closing balance in cents (from the accountant's FEC or trial balance), not the rounded euros of the printed balance sheet.
- **Depreciation** (`/exports/amortissements`): straight line from the inventory schedule, one OD entry at the end of the year, debit 6811, credit 28 followed by the digits of the asset account (2188 gives 28188). Not reversed on the first day of the next year.
- **Asset categories** follow the accounts the association's accountant uses, read in their FEC: 2188 for boats, engines and other nautical equipment (a free subdivision of 218, which the PCG lists up to 2187 only, opened by the application at installation, or on first use in an older one), 2181 for sails, masts and rigging (the accountant's 21814 « voiles et gréements »), 215 for tools and machines, 2182 for vehicles and trailers (their 21821 « remorques de route »), 2183 for office equipment. Depreciation then lands on 28188, 28181, 2815, 28182 and 28183, as in their accounts. 2154 is not used: the accountant never books on it.
- **Waiving an expense claim** (abandon de frais): the debt to the person (467) is settled against 75412 "Abandons de frais par les bénévoles", through a payment of method `WAIVER`. The tax receipt is not produced by the application.
- **Period lock**: no entry can be posted, reversed or reconciled on or before the locked date; a bank statement with new lines inside the lock is refused.

## Entries typed by hand

Journal OD, source `MANUAL`, immutable and cancelled by reversal like any other. Accounts 53 and 512,
and any account fed by a bank statement, are refused: their balances are checked against the cash box
and the statement. The optional reversal (extourne) is dated the first day of the next fiscal year.
The templates use 486 (prepaid expenses), 408 (invoices not yet received), 487 (deferred income), 418
(sales not yet invoiced) and 120 to 110 (allocation of a surplus), all from the chart of accounts of
the application; the allocation is the general assembly's decision. Class 8 accounts are neither part
of the result nor carried forward. To be confirmed by the accountant.

## To be confirmed by an accountant

None of the following has been validated by a professional.

- The mapping of each category to an account (`src/lib/server/chart/categories.ts`).
- Which purchases are assets: the user decides by picking the category; there is no amount threshold.
- 467 for expense claims.
- Cash accounting of pay: the application records no payslip, so net salaries and withholding tax
  paid are booked as salaries (6411) and contributions as 645 when they leave the bank. 421, 431 and
  4421 remain for an accountant who books the payroll.
- Investment grants received are booked to 131 and released to the result by `/exports/subventions` (debit 139,
  credit 747). The release follows the depreciation of the asset financed (PCG art. 312-1); an asset that is not
  depreciated is released over the years it may not be sold, a tenth a year otherwise. The entry into service starts
  the depreciation (PCG art. 214-12), so the date of the payment is never proposed. Account 747 replaces the former 777
  (PCG art. 1222-74). Source: PCG as of 1 January 2026, anc.gouv.fr. An operating grant is income as soon as it is
  awarded (741, ANC 2018-06 art. 142-8): only the decision of the funder tells one from the other.
- The release of a year is the total due at its end less what was released before, so that the years add up to the
  cent. The share of each grant is kept in `GrantRelease`: a later correction never changes what was booked.
  When several assets are financed without a split in the decision, the grant is spread by value (by analogy with the
  tax rule, BOI-BIC-PDSTK-10-30-10-20). No accounting rule was found for an asset sold before the end or one already
  worn when the grant is awarded: the application warns about the first and catches up the second; ask the accountant.
- Bank fees (627) and lease payments (612) are external costs, above EBE; only interest (66) is a
  financial cost.
- Splitting loan instalments between 164 and 6611, entered by hand from the loan schedule.
- The legal wording on quotes and invoices (VAT, late payment, recovery fee for professionals).
- Electronic invoicing obligations for an association not subject to VAT.
- Prepaid income (487), advances (419), gift vouchers sold and not used, orders not yet paid for a
  service of the next year.

## Not covered

Balance sheet, opening balances, depreciation entries, year-end entries, lettering, VAT.

## Reçu fiscal des dons des particuliers

Source : modèle officiel Cerfa n° 11580*05 (2041-RD), « Reçu des dons et versements effectués par les particuliers au titre des articles 200 et 978 du code général des impôts », publié sur impots.gouv.fr (mars 2023), et page service-public.gouv.fr/associations/vosdroits/R17454. Rubriques reprises : numéro d'ordre, organisme (dénomination, SIREN ou RNA, adresse, objet, catégorie « association loi 1901 »), donateur, montant en chiffres et en lettres, date du don, article 200 du CGI, forme du don (déclaration de don manuel), nature du don, mode de versement, date et signature, rappels des articles L. 80 C du LPF et 1740 A du CGI. Le ministère de la Culture précise qu'un modèle adapté à la charte de l'organisme est admis dès lors que toutes les mentions du modèle officiel sont reportées. L'application suppose une association loi 1901 d'intérêt général : l'éligibilité reste à la charge de l'association (rescrit possible, article L. 80 C du LPF). Le mécénat d'entreprise relève d'un autre modèle (Cerfa 16216).

## Chèques-vacances : commission de l'ANCV

Source : plaquettes tarifaires de l'ANCV pour les prestataires (PTL), static.ancv.com/ddmc/Documents/ANCV_Plaquette_tarifaire_2026_PTL.pdf et édition 2024 : le remboursement des chèques-vacances présentés à l'ANCV est assorti d'une commission de 2,5 % de leur valeur libératoire (le taux de 1 % de 2020-2021 était temporaire). L'ANCV verse donc la valeur faciale moins 2,5 %. Les paiements importés, comme ceux du comptoir, sont comptabilisés à leur valeur faciale au 5118 « Chèques-vacances à encaisser » ; au rapprochement du virement, l'application cherche les chèques-vacances dont la valeur faciale diminuée de 2,5 % donne le montant reçu (tolérance de 0,60 €), passe la valeur faciale du 5118 au 512 et comptabilise la retenue au débit du 6278 (« Autres frais et commissions sur prestations de services »), au crédit du 512. Le choix du 6278 est celui de l'application, à faire confirmer par le cabinet. Les chèques-vacances sont interchangeables : les plus anciens sont retenus.

## Chèques-vacances : compte d'attente 5118

Source : PCG 2026 (règlement ANC n° 2014-03, recueil au 1er janvier 2026, anc.gouv.fr), liste des comptes : le 511 « Valeurs à l'encaissement » se subdivise en 5111 à 5114 (coupons, chèques à encaisser, effets à l'encaissement, effets à l'escompte) ; l'article 1131-1 veut un plan de comptes « suffisamment détaillé pour permettre l'enregistrement des opérations » et permet d'ouvrir « toute subdivision nécessaire ». Un chèque-vacances reçu n'est pas de l'argent en banque tant que l'ANCV ne l'a pas remboursé : le compter au 512 éloigne le solde comptable du relevé, parfois de plusieurs mois. L'application ouvre donc la subdivision libre 5118 « Chèques-vacances à encaisser » (compte ouvert à l'installation, ou à la première écriture sur une installation plus ancienne), sur le modèle du 5112 des chèques, pour les deux cas où elle rapproche elle-même le virement de l'ANCV : les paiements importés de l'outil de vente et ceux du comptoir. Un chèque-vacances reçu sur une facture ordinaire ou en acompte sur un devis reste compté au 512, car le rapprochement d'une facture déjà réglée ne passe aucune écriture. Un paiement importé déjà rapproché de son virement avant l'arrivée de sa vente va directement au 512. Le paiement est débité au 5118 ; le jour où le virement de l'ANCV est rapproché, une écriture BQ porte la valeur faciale du 5118 au 512, puis la commission (ci-dessus). Annuler le rapprochement contre-passe ces écritures et le chèque-vacances retourne en attente. Les chèques-vacances importés avant ce compte et non rapprochés se passent en attente depuis « Banque › Encaissements », en cochant ceux que l'ANCV n'a pas encore remboursés (un virement comptabilisé à la main peut déjà les avoir couverts) : une écriture BQ 5118 / 512 à la date de chaque paiement, seulement dans un exercice ouvert et hors période verrouillée. Le numéro de compte est le choix de l'application, à faire confirmer par le cabinet.

## Working time (optional module)

Not an accounting rule, kept here with its sources. Only the sport collective agreement (CCNS,
IDCC 2511) is checked; other contracts are recorded without any check.

Agreement, consolidated text of 2 July 2025 as published by the Finistère sports committee
(https://www.finistereolympique.com/wp-content/uploads/07.25-texte-CCNS-2-juillet-2025.pdf);
Légifrance refuses automated reading, so compare with it before a dispute.

- 5.1.3: 10 hours a day, 8 for apprentices and minors; up to 12 hours twice a week, three times a
  month, twelve times a year. Without modulation, at most 15 weeks a year of 44 hours or more, and
  after 4 in a row the fifth is 35 hours at most.
- 5.2.3, modulated full time: 1575 hours plus the solidarity day, weeks from 0 to 48 hours, at most
  14 weeks at 48 hours, no more than 8 consecutive weeks of 41 hours or more with two weeks of 35
  hours (or paid leave) between two such runs, 44 hours on average over 12 weeks, contingent of 70
  overtime hours. Departure during the period: compared with an average of 35 hours a week.
- 5.2.4, modulated part time: a week never reaches 35 hours and stays within a third of the average
  agreed, at least 2 hours in a day worked and 28 hours in a month, no more than the yearly hours of
  the contract.
- 7.1.1: 30 working days (ouvrables) of leave: a contract carries its days worked a week (5 or 6) and proposes 25 or 30 days of leave, editable, and the sick-week average divides by those days; period from
  1 June to 31 May, which a contract may set otherwise (calendar or school year).

Law, read on the ministry's copy of the code (https://code.travail.gouv.fr/code-du-travail/l3121-44
and the same address for the other articles): L3121-41, L3121-44 and L3121-50 (only hours lost to a
collective interruption may be worked again, so sick days are never to be made up), L3141-10 and
R3141-4 (leave period), L3133-1 (public holidays). L3121-18, L3121-22, L3132-1 for the daily,
weekly average and six-day limits.

Sick leave in modulated time: the yearly overtime threshold is lowered by the absence weighed at the
average week of the contract, not at the hours planned (Cass. soc., 3 June 2026, n° 24-19.545,
https://www.legifrance.gouv.fr/juri/id/JURITEXT000054218385, known here through secondary
commentaries only). The application applies it to the overtime threshold; for what remains to be done
a sick day keeps its planned hours.

Choices of the application, to be confirmed: the yearly hours and the leave of a contract covering
part of a period are pro rata of calendar days; leave is not acquired month by month, nor added for
sickness (L3141-5 and L3141-5-1); the rest owed for hours worked on a weekly rest day or a public
holiday is not computed. Not checked: daily rest of 11 hours and daily span of 13 hours, since start
and end times are not recorded.

## Loan schedules

Computed from the terms: constant monthly instalment on the whole amount; while part of the loan is
not paid out, the capital part is the one of the whole loan and the interest is on the sum received.
Checked to the cent against schedules given by the association's lender, not against an official
rule: the lender's schedule always prevails.
