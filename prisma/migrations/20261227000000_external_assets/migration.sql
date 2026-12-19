CREATE TABLE "ExternalAsset" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "reference" TEXT NOT NULL,
    "accountCode" TEXT NOT NULL DEFAULT '',
    "label" TEXT NOT NULL,
    "date" TEXT NOT NULL DEFAULT '',
    "amountCents" INTEGER NOT NULL,
    "assetLineId" INTEGER,
    CONSTRAINT "ExternalAsset_assetLineId_fkey" FOREIGN KEY ("assetLineId") REFERENCES "AssetLine" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "ExternalAsset_reference_key" ON "ExternalAsset"("reference");
CREATE INDEX "ExternalAsset_assetLineId_idx" ON "ExternalAsset"("assetLineId");
