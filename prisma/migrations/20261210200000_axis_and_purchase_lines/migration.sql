-- AlterTable
ALTER TABLE "Organization" ADD COLUMN "axisLabel" TEXT NOT NULL DEFAULT 'Activité';

-- CreateTable
CREATE TABLE "AxisValue" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "position" INTEGER NOT NULL DEFAULT 0
);

-- CreateTable
CREATE TABLE "PurchaseLine" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "purchaseId" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    "label" TEXT NOT NULL DEFAULT '',
    "amountCents" INTEGER NOT NULL,
    "categoryId" INTEGER NOT NULL,
    "axisValueId" INTEGER,
    "serviceStart" TEXT NOT NULL DEFAULT '',
    "serviceEnd" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "PurchaseLine_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "Purchase" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PurchaseLine_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PurchaseLine_axisValueId_fkey" FOREIGN KEY ("axisValueId") REFERENCES "AxisValue" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- AlterTable
ALTER TABLE "SalesLine" ADD COLUMN "axisValueId" INTEGER REFERENCES "AxisValue" ("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateIndex
CREATE UNIQUE INDEX "AxisValue_name_key" ON "AxisValue"("name");

-- CreateIndex
CREATE INDEX "PurchaseLine_purchaseId_idx" ON "PurchaseLine"("purchaseId");

-- Every expense already recorded gets its single line
INSERT INTO "PurchaseLine" ("purchaseId", "position", "label", "amountCents", "categoryId")
SELECT "id", 1, '', "amountCents", "categoryId" FROM "Purchase";
