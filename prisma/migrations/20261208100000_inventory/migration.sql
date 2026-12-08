-- CreateTable
CREATE TABLE "Equipment" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "reference" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "family" TEXT NOT NULL DEFAULT '',
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "state" TEXT NOT NULL DEFAULT 'IN_SERVICE',
    "serialNumber" TEXT NOT NULL DEFAULT '',
    "location" TEXT NOT NULL DEFAULT '',
    "acquisitionDate" TEXT NOT NULL DEFAULT '',
    "dueDate" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "AssetLine" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "reference" TEXT,
    "label" TEXT NOT NULL,
    "family" TEXT NOT NULL DEFAULT '',
    "date" TEXT NOT NULL DEFAULT '',
    "amountCents" INTEGER NOT NULL,
    "years" INTEGER NOT NULL DEFAULT 0,
    "accountCode" TEXT NOT NULL DEFAULT '',
    "purchaseId" INTEGER,
    "investmentItemId" INTEGER,
    "notes" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "AssetLine_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "Purchase" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "AssetLine_investmentItemId_fkey" FOREIGN KEY ("investmentItemId") REFERENCES "InvestmentItem" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AssetShare" (
    "assetLineId" INTEGER NOT NULL,
    "equipmentId" INTEGER NOT NULL,

    PRIMARY KEY ("assetLineId", "equipmentId"),
    CONSTRAINT "AssetShare_assetLineId_fkey" FOREIGN KEY ("assetLineId") REFERENCES "AssetLine" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AssetShare_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "Equipment" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "EquipmentEvent" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "equipmentId" INTEGER NOT NULL,
    "date" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "costCents" INTEGER,
    "purchaseId" INTEGER,
    "notes" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "EquipmentEvent_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "Equipment" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "EquipmentEvent_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "Purchase" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Attachment" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "purchaseId" INTEGER,
    "salesDocumentId" INTEGER,
    "equipmentId" INTEGER,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Attachment_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "Purchase" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Attachment_salesDocumentId_fkey" FOREIGN KEY ("salesDocumentId") REFERENCES "SalesDocument" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Attachment_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "Equipment" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Attachment" ("createdAt", "fileName", "id", "mimeType", "purchaseId", "salesDocumentId", "sha256", "size", "storageKey") SELECT "createdAt", "fileName", "id", "mimeType", "purchaseId", "salesDocumentId", "sha256", "size", "storageKey" FROM "Attachment";
DROP TABLE "Attachment";
ALTER TABLE "new_Attachment" RENAME TO "Attachment";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "Equipment_reference_key" ON "Equipment"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "AssetLine_reference_key" ON "AssetLine"("reference");

-- CreateIndex
CREATE INDEX "AssetShare_equipmentId_idx" ON "AssetShare"("equipmentId");

-- CreateIndex
CREATE INDEX "EquipmentEvent_equipmentId_idx" ON "EquipmentEvent"("equipmentId");

