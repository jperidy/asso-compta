-- CreateTable
CREATE TABLE "GrantReceipt" (
    "entryId" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "grantId" INTEGER NOT NULL,
    CONSTRAINT "GrantReceipt_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "JournalEntry" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "GrantReceipt_grantId_fkey" FOREIGN KEY ("grantId") REFERENCES "InvestmentGrant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "GrantAsset" (
    "grantId" INTEGER NOT NULL,
    "assetLineId" INTEGER NOT NULL,
    "amountCents" INTEGER NOT NULL,

    PRIMARY KEY ("grantId", "assetLineId"),
    CONSTRAINT "GrantAsset_grantId_fkey" FOREIGN KEY ("grantId") REFERENCES "InvestmentGrant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "GrantAsset_assetLineId_fkey" FOREIGN KEY ("assetLineId") REFERENCES "AssetLine" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "GrantRelease" (
    "grantId" INTEGER NOT NULL,
    "fiscalYearId" INTEGER NOT NULL,
    "amountCents" INTEGER NOT NULL,

    PRIMARY KEY ("grantId", "fiscalYearId"),
    CONSTRAINT "GrantRelease_grantId_fkey" FOREIGN KEY ("grantId") REFERENCES "InvestmentGrant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "GrantRelease_fiscalYearId_fkey" FOREIGN KEY ("fiscalYearId") REFERENCES "FiscalYear" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_InvestmentGrant" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "label" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "startDate" TEXT NOT NULL,
    "years" INTEGER NOT NULL,
    "releasedBeforeCents" INTEGER NOT NULL DEFAULT 0,
    "releasedUntil" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "agreementId" INTEGER,
    CONSTRAINT "InvestmentGrant_agreementId_fkey" FOREIGN KEY ("agreementId") REFERENCES "Agreement" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_InvestmentGrant" ("amountCents", "id", "label", "startDate", "years") SELECT "amountCents", "id", "label", "startDate", "years" FROM "InvestmentGrant";
DROP TABLE "InvestmentGrant";
ALTER TABLE "new_InvestmentGrant" RENAME TO "InvestmentGrant";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "GrantReceipt_grantId_idx" ON "GrantReceipt"("grantId");

-- CreateIndex
CREATE INDEX "GrantAsset_assetLineId_idx" ON "GrantAsset"("assetLineId");

-- CreateIndex
CREATE INDEX "GrantRelease_fiscalYearId_idx" ON "GrantRelease"("fiscalYearId");
