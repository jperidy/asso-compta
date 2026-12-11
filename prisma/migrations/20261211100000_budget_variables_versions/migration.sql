CREATE TABLE "BudgetVariable" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "valueHundredths" INTEGER NOT NULL,
    "unit" TEXT NOT NULL DEFAULT '',
    "explanation" TEXT NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX "BudgetVariable_name_key" ON "BudgetVariable"("name");

CREATE TABLE "BudgetVersion" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "year" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "validatedOn" TEXT NOT NULL,
    "body" TEXT NOT NULL DEFAULT '',
    "snapshot" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "BudgetVersion_year_idx" ON "BudgetVersion"("year");
