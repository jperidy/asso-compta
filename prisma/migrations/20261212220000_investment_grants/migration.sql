CREATE TABLE "InvestmentGrant" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "label" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "startDate" TEXT NOT NULL,
    "years" INTEGER NOT NULL
);
