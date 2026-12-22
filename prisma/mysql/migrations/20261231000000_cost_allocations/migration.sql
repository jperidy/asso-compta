-- CreateTable
CREATE TABLE `CostAllocation` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `purchaseId` INTEGER NULL,
    `transactionId` INTEGER NULL,
    `categoryId` INTEGER NOT NULL,
    `amountCents` INTEGER NOT NULL,
    `label` VARCHAR(500) NOT NULL DEFAULT '',
    `targetKind` ENUM('EQUIPMENT', 'ASSEMBLY', 'FLEET', 'CATEGORY') NOT NULL,
    `targetId` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `CostAllocation_purchaseId_idx`(`purchaseId`),
    INDEX `CostAllocation_transactionId_idx`(`transactionId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `CostAllocationShare` (
    `allocationId` INTEGER NOT NULL,
    `equipmentId` INTEGER NOT NULL,
    `amountCents` INTEGER NOT NULL,

    INDEX `CostAllocationShare_equipmentId_idx`(`equipmentId`),
    PRIMARY KEY (`allocationId`, `equipmentId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- AddForeignKey
ALTER TABLE `CostAllocation` ADD CONSTRAINT `CostAllocation_purchaseId_fkey` FOREIGN KEY (`purchaseId`) REFERENCES `Purchase`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CostAllocation` ADD CONSTRAINT `CostAllocation_transactionId_fkey` FOREIGN KEY (`transactionId`) REFERENCES `BankTransaction`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CostAllocation` ADD CONSTRAINT `CostAllocation_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `Category`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CostAllocationShare` ADD CONSTRAINT `CostAllocationShare_allocationId_fkey` FOREIGN KEY (`allocationId`) REFERENCES `CostAllocation`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CostAllocationShare` ADD CONSTRAINT `CostAllocationShare_equipmentId_fkey` FOREIGN KEY (`equipmentId`) REFERENCES `Equipment`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE `Category` ADD COLUMN `onEquipment` BOOLEAN NOT NULL DEFAULT false;

UPDATE `Category` SET `onEquipment` = true
WHERE `kind` = 'EXPENSE' AND `isAsset` = false AND (`topic` = 'equipment' OR `accountCode` IN ('6135', '6155', '6156'));
