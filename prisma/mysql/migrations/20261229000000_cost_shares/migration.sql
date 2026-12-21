ALTER TABLE `AssetShare` ADD COLUMN `amountCents` INTEGER NULL;
ALTER TABLE `EquipmentEvent` ADD COLUMN `shareGroup` VARCHAR(191) NULL;
CREATE INDEX `EquipmentEvent_shareGroup_idx` ON `EquipmentEvent`(`shareGroup`);
