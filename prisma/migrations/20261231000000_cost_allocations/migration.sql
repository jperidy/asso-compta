
-- CreateTable
CREATE TABLE "CostAllocation" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "purchaseId" INTEGER,
    "transactionId" INTEGER,
    "categoryId" INTEGER NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "label" TEXT NOT NULL DEFAULT '',
    "targetKind" TEXT NOT NULL,
    "targetId" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CostAllocation_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "Purchase" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CostAllocation_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "BankTransaction" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CostAllocation_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CostAllocationShare" (
    "allocationId" INTEGER NOT NULL,
    "equipmentId" INTEGER NOT NULL,
    "amountCents" INTEGER NOT NULL,

    PRIMARY KEY ("allocationId", "equipmentId"),
    CONSTRAINT "CostAllocationShare_allocationId_fkey" FOREIGN KEY ("allocationId") REFERENCES "CostAllocation" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CostAllocationShare_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "Equipment" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "CostAllocation_purchaseId_idx" ON "CostAllocation"("purchaseId");

-- CreateIndex
CREATE INDEX "CostAllocation_transactionId_idx" ON "CostAllocation"("transactionId");

-- CreateIndex
CREATE INDEX "CostAllocationShare_equipmentId_idx" ON "CostAllocationShare"("equipmentId");


-- AlterTable
ALTER TABLE "Category" ADD COLUMN "onEquipment" BOOLEAN NOT NULL DEFAULT false;

UPDATE "Category" SET "onEquipment" = true
WHERE "kind" = 'EXPENSE' AND "isAsset" = false AND ("topic" = 'equipment' OR "accountCode" IN ('6135', '6155', '6156'));
