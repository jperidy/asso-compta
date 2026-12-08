-- AlterTable
ALTER TABLE `Attachment` ADD COLUMN `equipmentId` INTEGER NULL;

-- CreateTable
CREATE TABLE `Equipment` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `reference` VARCHAR(191) NOT NULL,
    `name` VARCHAR(500) NOT NULL,
    `family` VARCHAR(191) NOT NULL DEFAULT '',
    `quantity` INTEGER NOT NULL DEFAULT 1,
    `state` ENUM('IN_SERVICE', 'OUT_OF_SERVICE', 'DISPOSED') NOT NULL DEFAULT 'IN_SERVICE',
    `serialNumber` VARCHAR(191) NOT NULL DEFAULT '',
    `location` VARCHAR(191) NOT NULL DEFAULT '',
    `acquisitionDate` VARCHAR(191) NOT NULL DEFAULT '',
    `dueDate` VARCHAR(191) NOT NULL DEFAULT '',
    `notes` VARCHAR(2000) NOT NULL DEFAULT '',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Equipment_reference_key`(`reference`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `AssetLine` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `reference` VARCHAR(191) NULL,
    `label` VARCHAR(500) NOT NULL,
    `family` VARCHAR(191) NOT NULL DEFAULT '',
    `date` VARCHAR(191) NOT NULL DEFAULT '',
    `amountCents` INTEGER NOT NULL,
    `years` INTEGER NOT NULL DEFAULT 0,
    `accountCode` VARCHAR(191) NOT NULL DEFAULT '',
    `purchaseId` INTEGER NULL,
    `investmentItemId` INTEGER NULL,
    `notes` VARCHAR(2000) NOT NULL DEFAULT '',

    UNIQUE INDEX `AssetLine_reference_key`(`reference`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `AssetShare` (
    `assetLineId` INTEGER NOT NULL,
    `equipmentId` INTEGER NOT NULL,

    INDEX `AssetShare_equipmentId_idx`(`equipmentId`),
    PRIMARY KEY (`assetLineId`, `equipmentId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `EquipmentEvent` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `equipmentId` INTEGER NOT NULL,
    `date` VARCHAR(191) NOT NULL,
    `kind` ENUM('REPAIR', 'MAINTENANCE', 'CHECK', 'DISPOSAL', 'OTHER') NOT NULL,
    `label` VARCHAR(500) NOT NULL,
    `costCents` INTEGER NULL,
    `purchaseId` INTEGER NULL,
    `notes` VARCHAR(2000) NOT NULL DEFAULT '',

    INDEX `EquipmentEvent_equipmentId_idx`(`equipmentId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- AddForeignKey
ALTER TABLE `Attachment` ADD CONSTRAINT `Attachment_equipmentId_fkey` FOREIGN KEY (`equipmentId`) REFERENCES `Equipment`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AssetLine` ADD CONSTRAINT `AssetLine_purchaseId_fkey` FOREIGN KEY (`purchaseId`) REFERENCES `Purchase`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AssetLine` ADD CONSTRAINT `AssetLine_investmentItemId_fkey` FOREIGN KEY (`investmentItemId`) REFERENCES `InvestmentItem`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AssetShare` ADD CONSTRAINT `AssetShare_assetLineId_fkey` FOREIGN KEY (`assetLineId`) REFERENCES `AssetLine`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AssetShare` ADD CONSTRAINT `AssetShare_equipmentId_fkey` FOREIGN KEY (`equipmentId`) REFERENCES `Equipment`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EquipmentEvent` ADD CONSTRAINT `EquipmentEvent_equipmentId_fkey` FOREIGN KEY (`equipmentId`) REFERENCES `Equipment`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EquipmentEvent` ADD CONSTRAINT `EquipmentEvent_purchaseId_fkey` FOREIGN KEY (`purchaseId`) REFERENCES `Purchase`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

