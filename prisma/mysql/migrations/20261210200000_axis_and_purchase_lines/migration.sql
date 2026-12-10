-- AlterTable
ALTER TABLE `Organization` ADD COLUMN `axisLabel` VARCHAR(191) NOT NULL DEFAULT 'Activité';

-- AlterTable
ALTER TABLE `SalesLine` ADD COLUMN `axisValueId` INTEGER NULL;

-- CreateTable
CREATE TABLE `AxisValue` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `position` INTEGER NOT NULL DEFAULT 0,

    UNIQUE INDEX `AxisValue_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `PurchaseLine` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `purchaseId` INTEGER NOT NULL,
    `position` INTEGER NOT NULL,
    `label` VARCHAR(500) NOT NULL DEFAULT '',
    `amountCents` INTEGER NOT NULL,
    `categoryId` INTEGER NOT NULL,
    `axisValueId` INTEGER NULL,
    `serviceStart` VARCHAR(191) NOT NULL DEFAULT '',
    `serviceEnd` VARCHAR(191) NOT NULL DEFAULT '',

    INDEX `PurchaseLine_purchaseId_idx`(`purchaseId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- AddForeignKey
ALTER TABLE `SalesLine` ADD CONSTRAINT `SalesLine_axisValueId_fkey` FOREIGN KEY (`axisValueId`) REFERENCES `AxisValue`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PurchaseLine` ADD CONSTRAINT `PurchaseLine_purchaseId_fkey` FOREIGN KEY (`purchaseId`) REFERENCES `Purchase`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PurchaseLine` ADD CONSTRAINT `PurchaseLine_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `Category`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PurchaseLine` ADD CONSTRAINT `PurchaseLine_axisValueId_fkey` FOREIGN KEY (`axisValueId`) REFERENCES `AxisValue`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- Every expense already recorded gets its single line
INSERT INTO `PurchaseLine` (`purchaseId`, `position`, `label`, `amountCents`, `categoryId`)
SELECT `id`, 1, '', `amountCents`, `categoryId` FROM `Purchase`;
