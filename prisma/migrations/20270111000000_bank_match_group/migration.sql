-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_BankMatch" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "transactionId" INTEGER NOT NULL,
    "groupedWithId" INTEGER,
    "purchaseId" INTEGER,
    "salesDocumentId" INTEGER,
    "operationId" INTEGER,
    "amountCents" INTEGER NOT NULL DEFAULT 0,
    "paidByMatch" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "BankMatch_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "BankTransaction" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "BankMatch_groupedWithId_fkey" FOREIGN KEY ("groupedWithId") REFERENCES "BankTransaction" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "BankMatch_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "Purchase" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "BankMatch_salesDocumentId_fkey" FOREIGN KEY ("salesDocumentId") REFERENCES "SalesDocument" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_BankMatch" ("amountCents", "id", "operationId", "paidByMatch", "purchaseId", "salesDocumentId", "transactionId") SELECT "amountCents", "id", "operationId", "paidByMatch", "purchaseId", "salesDocumentId", "transactionId" FROM "BankMatch";
DROP TABLE "BankMatch";
ALTER TABLE "new_BankMatch" RENAME TO "BankMatch";
CREATE UNIQUE INDEX "BankMatch_operationId_key" ON "BankMatch"("operationId");
CREATE INDEX "BankMatch_purchaseId_idx" ON "BankMatch"("purchaseId");
CREATE INDEX "BankMatch_salesDocumentId_idx" ON "BankMatch"("salesDocumentId");
CREATE INDEX "BankMatch_transactionId_idx" ON "BankMatch"("transactionId");
CREATE INDEX "BankMatch_groupedWithId_idx" ON "BankMatch"("groupedWithId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

