-- CreateTable
CREATE TABLE "InvoicePayment" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "purchaseId" INTEGER,
    "salesDocumentId" INTEGER,
    "date" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "reference" TEXT NOT NULL DEFAULT '',
    "entryId" INTEGER,
    "matchId" INTEGER,
    CONSTRAINT "InvoicePayment_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "Purchase" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "InvoicePayment_salesDocumentId_fkey" FOREIGN KEY ("salesDocumentId") REFERENCES "SalesDocument" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "InvoicePayment_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "BankMatch" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_BankMatch" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "transactionId" INTEGER NOT NULL,
    "purchaseId" INTEGER,
    "salesDocumentId" INTEGER,
    "operationId" INTEGER,
    "amountCents" INTEGER NOT NULL DEFAULT 0,
    "paidByMatch" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "BankMatch_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "BankTransaction" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "BankMatch_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "Purchase" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "BankMatch_salesDocumentId_fkey" FOREIGN KEY ("salesDocumentId") REFERENCES "SalesDocument" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_BankMatch" ("id", "operationId", "paidByMatch", "purchaseId", "salesDocumentId", "transactionId") SELECT "id", "operationId", "paidByMatch", "purchaseId", "salesDocumentId", "transactionId" FROM "BankMatch";
DROP TABLE "BankMatch";
ALTER TABLE "new_BankMatch" RENAME TO "BankMatch";
CREATE UNIQUE INDEX "BankMatch_operationId_key" ON "BankMatch"("operationId");
CREATE INDEX "BankMatch_purchaseId_idx" ON "BankMatch"("purchaseId");
CREATE INDEX "BankMatch_salesDocumentId_idx" ON "BankMatch"("salesDocumentId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "InvoicePayment_matchId_key" ON "InvoicePayment"("matchId");

-- CreateIndex
CREATE INDEX "InvoicePayment_purchaseId_idx" ON "InvoicePayment"("purchaseId");

-- CreateIndex
CREATE INDEX "InvoicePayment_salesDocumentId_idx" ON "InvoicePayment"("salesDocumentId");

-- Each document paid so far becomes one payment for its whole amount, with its journal entry
INSERT INTO InvoicePayment (purchaseId, date, method, amountCents, reference, entryId)
SELECT p.id, p.paymentDate, p.paymentMethod, p.amountCents, p.paymentReference,
  (SELECT MAX(e.id) FROM JournalEntry e
    WHERE e.sourceType = 'PURCHASE' AND e.sourceId = p.id AND e.journal IN ('BQ', 'CA')
      AND e.reversesId IS NULL
      AND NOT EXISTS (SELECT 1 FROM JournalEntry r WHERE r.reversesId = e.id))
FROM Purchase p
WHERE p.paymentDate IS NOT NULL AND p.paymentMethod IS NOT NULL;

INSERT INTO InvoicePayment (salesDocumentId, date, method, amountCents, reference, entryId)
SELECT s.id, s.paymentDate, s.paymentMethod, s.totalCents, '',
  (SELECT MAX(e.id) FROM JournalEntry e
    WHERE e.sourceType = 'SALE' AND e.sourceId = s.id AND e.journal IN ('BQ', 'CA')
      AND e.reversesId IS NULL
      AND NOT EXISTS (SELECT 1 FROM JournalEntry r WHERE r.reversesId = e.id))
FROM SalesDocument s
WHERE s.kind = 'INVOICE' AND s.externalSystem = '' AND s.paymentDate IS NOT NULL
  AND s.paymentMethod IS NOT NULL;

-- A bank link covers the whole document it was made for
UPDATE BankMatch SET amountCents = (SELECT p.amountCents FROM Purchase p WHERE p.id = BankMatch.purchaseId)
WHERE purchaseId IS NOT NULL;
UPDATE BankMatch SET amountCents = (SELECT s.totalCents FROM SalesDocument s WHERE s.id = BankMatch.salesDocumentId)
WHERE salesDocumentId IS NOT NULL;

UPDATE InvoicePayment SET matchId = (
  SELECT m.id FROM BankMatch m WHERE m.purchaseId = InvoicePayment.purchaseId AND m.paidByMatch = 1)
WHERE purchaseId IS NOT NULL;
UPDATE InvoicePayment SET matchId = (
  SELECT m.id FROM BankMatch m WHERE m.salesDocumentId = InvoicePayment.salesDocumentId AND m.paidByMatch = 1)
WHERE salesDocumentId IS NOT NULL;
