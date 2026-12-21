ALTER TABLE "AssetShare" ADD COLUMN "amountCents" INTEGER;
ALTER TABLE "EquipmentEvent" ADD COLUMN "shareGroup" TEXT;
CREATE INDEX "EquipmentEvent_shareGroup_idx" ON "EquipmentEvent"("shareGroup");
