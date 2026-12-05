-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_BankTransaction" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "accountId" INTEGER NOT NULL,
    "fitid" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "reference" TEXT NOT NULL DEFAULT '',
    "posted" BOOLEAN NOT NULL DEFAULT false,
    "ignored" BOOLEAN NOT NULL DEFAULT false,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "budgetLineId" INTEGER,
    "budgetSource" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "BankTransaction_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "BankAccount" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "BankTransaction_budgetLineId_fkey" FOREIGN KEY ("budgetLineId") REFERENCES "BudgetLine" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_BankTransaction" ("accountId", "amountCents", "archived", "budgetLineId", "date", "fitid", "id", "ignored", "label", "posted", "reference") SELECT "accountId", "amountCents", "archived", "budgetLineId", "date", "fitid", "id", "ignored", "label", "posted", "reference" FROM "BankTransaction";
DROP TABLE "BankTransaction";
ALTER TABLE "new_BankTransaction" RENAME TO "BankTransaction";
CREATE INDEX "BankTransaction_date_idx" ON "BankTransaction"("date");
CREATE UNIQUE INDEX "BankTransaction_accountId_fitid_key" ON "BankTransaction"("accountId", "fitid");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
