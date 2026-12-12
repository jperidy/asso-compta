ALTER TABLE `Attachment` ADD COLUMN `productId` INTEGER NULL;
ALTER TABLE `Attachment` ADD CONSTRAINT `Attachment_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `Product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `EquipmentEvent` ADD COLUMN `planned` BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE `Product` ADD COLUMN `atCounter` BOOLEAN NOT NULL DEFAULT false;

-- What the till already offered stays on it
UPDATE `Product` SET `atCounter` = `active`;
