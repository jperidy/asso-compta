ALTER TABLE "BudgetVariable" ADD COLUMN "year" INTEGER NOT NULL DEFAULT 0;
UPDATE "BudgetVariable" SET "year" = COALESCE((SELECT MIN("year") FROM "Budget" WHERE "quantityVariableId" = "BudgetVariable"."id" OR "priceVariableId" = "BudgetVariable"."id"), CAST(strftime('%Y', 'now') AS INTEGER));
DROP INDEX "BudgetVariable_name_key";
CREATE UNIQUE INDEX "BudgetVariable_year_name_key" ON "BudgetVariable"("year", "name");
