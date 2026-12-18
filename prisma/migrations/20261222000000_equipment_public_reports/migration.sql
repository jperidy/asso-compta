-- AlterTable
ALTER TABLE "Equipment" ADD COLUMN "publicCode" TEXT;

-- CreateTable
CREATE TABLE "EquipmentReport" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "equipmentId" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "author" TEXT NOT NULL DEFAULT '',
    "state" TEXT NOT NULL DEFAULT 'OPEN',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" DATETIME,
    "closedBy" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "EquipmentReport_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "Equipment" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Equipment_publicCode_key" ON "Equipment"("publicCode");

-- CreateIndex
CREATE INDEX "EquipmentReport_equipmentId_idx" ON "EquipmentReport"("equipmentId");

-- CreateIndex
CREATE INDEX "EquipmentReport_state_idx" ON "EquipmentReport"("state");
