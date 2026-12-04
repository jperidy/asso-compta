-- CreateTable
CREATE TABLE "BudgetLine" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "section" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "internal" BOOLEAN NOT NULL DEFAULT false,
    "method" TEXT NOT NULL DEFAULT 'REPLAY'
);

-- CreateTable
CREATE TABLE "Budget" (
    "year" INTEGER NOT NULL,
    "lineId" INTEGER NOT NULL,
    "amountCents" INTEGER NOT NULL,

    PRIMARY KEY ("year", "lineId"),
    CONSTRAINT "Budget_lineId_fkey" FOREIGN KEY ("lineId") REFERENCES "BudgetLine" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "InvestmentItem" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "family" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "isAsset" BOOLEAN NOT NULL DEFAULT true,
    "year" INTEGER NOT NULL,
    "quarter" INTEGER,
    "quantity" INTEGER NOT NULL,
    "unitPriceCents" INTEGER NOT NULL,
    "funding" TEXT NOT NULL DEFAULT '',
    "depreciationYears" INTEGER NOT NULL DEFAULT 5,
    "priority" INTEGER,
    "approved" BOOLEAN NOT NULL DEFAULT true
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_BankAccount" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "bankId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "accountCode" TEXT NOT NULL,
    "balanceCents" INTEGER NOT NULL,
    "balanceDate" TEXT NOT NULL,
    "knownSince" TEXT NOT NULL,
    "statementSince" TEXT NOT NULL DEFAULT ''
);
INSERT INTO "new_BankAccount" ("accountCode", "balanceCents", "balanceDate", "bankId", "branchId", "id", "knownSince", "name", "number") SELECT "accountCode", "balanceCents", "balanceDate", "bankId", "branchId", "id", "knownSince", "name", "number" FROM "BankAccount";
DROP TABLE "BankAccount";
ALTER TABLE "new_BankAccount" RENAME TO "BankAccount";
CREATE UNIQUE INDEX "BankAccount_bankId_branchId_number_key" ON "BankAccount"("bankId", "branchId", "number");
CREATE TABLE "new_BankRule" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "pattern" TEXT NOT NULL,
    "categoryId" INTEGER,
    "accountCode" TEXT NOT NULL DEFAULT '',
    "budgetLineId" INTEGER,
    CONSTRAINT "BankRule_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "BankRule_budgetLineId_fkey" FOREIGN KEY ("budgetLineId") REFERENCES "BudgetLine" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_BankRule" ("accountCode", "categoryId", "id", "pattern") SELECT "accountCode", "categoryId", "id", "pattern" FROM "BankRule";
DROP TABLE "BankRule";
ALTER TABLE "new_BankRule" RENAME TO "BankRule";
CREATE UNIQUE INDEX "BankRule_pattern_key" ON "BankRule"("pattern");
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
    CONSTRAINT "BankTransaction_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "BankAccount" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "BankTransaction_budgetLineId_fkey" FOREIGN KEY ("budgetLineId") REFERENCES "BudgetLine" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_BankTransaction" ("accountId", "amountCents", "date", "fitid", "id", "ignored", "label", "posted", "reference") SELECT "accountId", "amountCents", "date", "fitid", "id", "ignored", "label", "posted", "reference" FROM "BankTransaction";
DROP TABLE "BankTransaction";
ALTER TABLE "new_BankTransaction" RENAME TO "BankTransaction";
CREATE INDEX "BankTransaction_date_idx" ON "BankTransaction"("date");
CREATE UNIQUE INDEX "BankTransaction_accountId_fitid_key" ON "BankTransaction"("accountId", "fitid");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "BudgetLine_name_key" ON "BudgetLine"("name");

-- Accounts imported before this column existed only held bank statements
UPDATE "BankAccount" SET "statementSince" = "knownSince";
