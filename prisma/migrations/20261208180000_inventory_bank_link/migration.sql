-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_AssetLine" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "reference" TEXT,
    "label" TEXT NOT NULL,
    "family" TEXT NOT NULL DEFAULT '',
    "date" TEXT NOT NULL DEFAULT '',
    "amountCents" INTEGER NOT NULL,
    "years" INTEGER NOT NULL DEFAULT 0,
    "accountCode" TEXT NOT NULL DEFAULT '',
    "purchaseId" INTEGER,
    "transactionId" INTEGER,
    "investmentItemId" INTEGER,
    "notes" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "AssetLine_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "Purchase" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "AssetLine_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "BankTransaction" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "AssetLine_investmentItemId_fkey" FOREIGN KEY ("investmentItemId") REFERENCES "InvestmentItem" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_AssetLine" ("accountCode", "amountCents", "date", "family", "id", "investmentItemId", "label", "notes", "purchaseId", "reference", "years") SELECT "accountCode", "amountCents", "date", "family", "id", "investmentItemId", "label", "notes", "purchaseId", "reference", "years" FROM "AssetLine";
DROP TABLE "AssetLine";
ALTER TABLE "new_AssetLine" RENAME TO "AssetLine";
CREATE UNIQUE INDEX "AssetLine_reference_key" ON "AssetLine"("reference");
CREATE TABLE "new_EquipmentEvent" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "equipmentId" INTEGER NOT NULL,
    "date" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "costCents" INTEGER,
    "purchaseId" INTEGER,
    "transactionId" INTEGER,
    "notes" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "EquipmentEvent_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "Equipment" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "EquipmentEvent_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "Purchase" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "EquipmentEvent_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "BankTransaction" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_EquipmentEvent" ("costCents", "date", "equipmentId", "id", "kind", "label", "notes", "purchaseId") SELECT "costCents", "date", "equipmentId", "id", "kind", "label", "notes", "purchaseId" FROM "EquipmentEvent";
DROP TABLE "EquipmentEvent";
ALTER TABLE "new_EquipmentEvent" RENAME TO "EquipmentEvent";
CREATE INDEX "EquipmentEvent_equipmentId_idx" ON "EquipmentEvent"("equipmentId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

