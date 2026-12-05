-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_BankRule" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "pattern" TEXT NOT NULL,
    "minCents" INTEGER NOT NULL DEFAULT 0,
    "categoryId" INTEGER,
    "accountCode" TEXT NOT NULL DEFAULT '',
    "budgetLineId" INTEGER,
    CONSTRAINT "BankRule_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "BankRule_budgetLineId_fkey" FOREIGN KEY ("budgetLineId") REFERENCES "BudgetLine" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_BankRule" ("accountCode", "budgetLineId", "categoryId", "id", "pattern") SELECT "accountCode", "budgetLineId", "categoryId", "id", "pattern" FROM "BankRule";
DROP TABLE "BankRule";
ALTER TABLE "new_BankRule" RENAME TO "BankRule";
CREATE UNIQUE INDEX "BankRule_pattern_minCents_key" ON "BankRule"("pattern", "minCents");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
