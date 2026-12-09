
-- AlterTable
ALTER TABLE `Agreement` ADD COLUMN `funderId` INTEGER NULL;

-- CreateTable
CREATE TABLE `SupplierAlias` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `contactId` INTEGER NOT NULL,
    `pattern` VARCHAR(191) NOT NULL,

    UNIQUE INDEX `SupplierAlias_contactId_pattern_key`(`contactId`, `pattern`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- AddForeignKey
ALTER TABLE `Agreement` ADD CONSTRAINT `Agreement_funderId_fkey` FOREIGN KEY (`funderId`) REFERENCES `Funder`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SupplierAlias` ADD CONSTRAINT `SupplierAlias_contactId_fkey` FOREIGN KEY (`contactId`) REFERENCES `Contact`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

