-- CreateTable
CREATE TABLE "PastAmount" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "year" INTEGER NOT NULL,
    "date" TEXT NOT NULL,
    "dated" BOOLEAN NOT NULL,
    "accountCode" TEXT NOT NULL,
    "label" TEXT NOT NULL DEFAULT '',
    "amountCents" INTEGER NOT NULL
);

-- CreateTable
CREATE TABLE "ActivityAccount" (
    "accountCode" TEXT NOT NULL PRIMARY KEY,
    "activity" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "ActivityBudget" (
    "year" INTEGER NOT NULL,
    "activity" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,

    PRIMARY KEY ("year", "activity")
);

-- CreateIndex
CREATE INDEX "PastAmount_year_idx" ON "PastAmount"("year");

