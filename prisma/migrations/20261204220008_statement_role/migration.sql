/*
  Warnings:

  - You are about to drop the column `internal` on the `BudgetLine` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Budget" (
    "year" INTEGER NOT NULL,
    "lineId" INTEGER NOT NULL,
    "amountCents" INTEGER,
    "actualCents" INTEGER,

    PRIMARY KEY ("year", "lineId"),
    CONSTRAINT "Budget_lineId_fkey" FOREIGN KEY ("lineId") REFERENCES "BudgetLine" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Budget" ("amountCents", "lineId", "year") SELECT "amountCents", "lineId", "year" FROM "Budget";
DROP TABLE "Budget";
ALTER TABLE "new_Budget" RENAME TO "Budget";
CREATE TABLE "new_BudgetLine" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "section" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "role" TEXT NOT NULL DEFAULT 'OTHER_CASH',
    "method" TEXT NOT NULL DEFAULT 'REPLAY'
);
INSERT INTO "new_BudgetLine" ("id", "method", "name", "position", "section") SELECT "id", "method", "name", "position", "section" FROM "BudgetLine";
DROP TABLE "BudgetLine";
ALTER TABLE "new_BudgetLine" RENAME TO "BudgetLine";
CREATE UNIQUE INDEX "BudgetLine_name_key" ON "BudgetLine"("name");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
