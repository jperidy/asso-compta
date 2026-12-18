-- AlterTable
ALTER TABLE `Equipment` ADD COLUMN `publicCode` VARCHAR(191) NULL;

-- CreateTable
CREATE TABLE `EquipmentReport` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `equipmentId` INTEGER NOT NULL,
    `description` VARCHAR(2000) NOT NULL,
    `author` VARCHAR(191) NOT NULL DEFAULT '',
    `state` ENUM('OPEN', 'HANDLED', 'DISMISSED') NOT NULL DEFAULT 'OPEN',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `closedAt` DATETIME(3) NULL,
    `closedBy` VARCHAR(191) NOT NULL DEFAULT '',

    INDEX `EquipmentReport_equipmentId_idx`(`equipmentId`),
    INDEX `EquipmentReport_state_idx`(`state`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateIndex
CREATE UNIQUE INDEX `Equipment_publicCode_key` ON `Equipment`(`publicCode`);

-- AddForeignKey
ALTER TABLE `EquipmentReport` ADD CONSTRAINT `EquipmentReport_equipmentId_fkey` FOREIGN KEY (`equipmentId`) REFERENCES `Equipment`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
