-- AlterTable
ALTER TABLE `AssetLine` ADD COLUMN `transactionId` INTEGER NULL;

-- AlterTable
ALTER TABLE `EquipmentEvent` ADD COLUMN `transactionId` INTEGER NULL;

-- AddForeignKey
ALTER TABLE `AssetLine` ADD CONSTRAINT `AssetLine_transactionId_fkey` FOREIGN KEY (`transactionId`) REFERENCES `BankTransaction`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EquipmentEvent` ADD CONSTRAINT `EquipmentEvent_transactionId_fkey` FOREIGN KEY (`transactionId`) REFERENCES `BankTransaction`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

